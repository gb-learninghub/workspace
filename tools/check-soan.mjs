/* Kiểm trang bài của đề soạn trong Học liệu (soan/*.html, soan/run.js) trên Chrome ngầm, server giả, không ra mạng.
   Lấy chính nội dung đề đang làm khung cho đi qua đường mới rồi so từng chữ với file gốc: Mock, Practice, In-class phải giống hệt.
   node tools/check-soan.mjs [thư mục lưu ảnh] */
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), SHOT = process.argv[2], CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', wait = ms => new Promise(r => setTimeout(r, ms));
const FRAME = Object.fromEntries([.../(\w+): '([^']+-)'/g[Symbol.matchAll](/FRAME = \{([^}]*)\}/.exec(fs.readFileSync(path.join(ROOT, 'soan/run.js'), 'utf8'))[1])].map(m => [m[1], m[2]]));
const dataOf = f => { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'), a = t.indexOf('window.DATA=') + 12; return JSON.parse(t.slice(a, t.indexOf('</script>', a)).replace(/;\s*$/, '')); };
let live = null, extra = {}, calls = [], net = true;
/* server Supabase giả: trang gọi tới tên miền thật, chặn ngay trong trang rồi hỏi server này */
const STUB = `<script>if(!window.__st){window.__st=1;window.__err=[];addEventListener('error',e=>{if(e.message)__err.push(e.message)});window.WebSocket=function(){this.readyState=0;this.send=this.close=this.addEventListener=this.removeEventListener=function(){}};window.WebSocket.OPEN=1;
const F=window.fetch;window.fetch=(u,o)=>{const m=/rpc\\/(\\w+)/.exec(String(u));return m?F('/rpc/'+m[1],{method:'POST',body:o&&o.body}):F(u,o)}}</script>`;
const reply = (f, b) => {
  calls.push([f, b]); const no = m => [400, { message: m }];
  if (f === 'student_exam') return b.p_student_code === 'HS1' ? [200, { code: 'tn2627-97-' + (b.p_kind === 'mock' ? 'Mock' : 'Practice'), name: 'x', live, ...extra }] : no(b.p_student_code === 'HS2' ? 'assignment_not_found' : 'student_not_found');
  if (f === 'teacher_exam') return b.p_teacher_code === '0000' ? [200, { code: 'tn2627-97', live, teacher: extra.teacher, ...extra }] : no('forbidden');
  return [200, { student_assignment: { student_name: 'Em Thử', class_code: 'AC12' }, get_progress: { answers: {}, parts: [] }, teacher_review: { students: [], key: {} }, teacher_roster: { students: [], live: [] }, submit_assignment_part: { part: 1, attempt_no: 1, counts_for_score: true, score: 3, total: 40, items: [] } }[f] || []];
};
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const srv = http.createServer((r, s) => {
  const u = decodeURIComponent(r.url.split('?')[0]).slice(1);
  if (u.startsWith('rpc/')) { if (!net) return r.socket.destroy(); let b = ''; r.on('data', x => { b += x; }); r.on('end', () => { const [c, j] = reply(u.slice(4), JSON.parse(b || '{}')); s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(j)); }); return; }
  const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); return s.end(); }
  let b = fs.readFileSync(f); if (u.endsWith('.html')) b = String(b).replace('<head>', () => '<head>' + STUB); s.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': (TYPE[u.split('.').pop()] || 'application/octet-stream') + ';charset=utf-8' }); s.end(b);
}); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const URL0 = `http://127.0.0.1:${srv.address().port}/`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cksoan-')), ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--window-size=1440,900', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 80 && !port; i++) { await wait(250); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* chờ */ } }
const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page').webSocketDebuggerUrl), cb = new Map(); let id = 0; await new Promise(r => { ws.onopen = r; }); ws.onmessage = e => { const m = JSON.parse(e.data); if (cb.has(m.id)) { cb.get(m.id)(m); cb.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { cb.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const E = async x => { const m = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true }); if (m.error || m.result.exceptionDetails) throw new Error(x.slice(0, 80) + ' → ' + JSON.stringify(m.error || m.result.exceptionDetails.exception).slice(0, 300)); return m.result.result.value; };
const until = async (x, t = 8000) => { for (const end = Date.now() + t; Date.now() < end; await wait(60)) { try { if (await E(x)) return true; } catch { /* đang tải */ } } throw new Error('Chờ mãi không thấy: ' + x); };
const open = async u => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: URL0 + u }); await until(`document.readyState==='complete'&&location.pathname!=='blank'`); };
const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }), shot = async n => { if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); fs.writeFileSync(path.join(SHOT, n + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); } };
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? '✔ ' : '✖ ') + n + (c || x == null ? '' : ' | ' + JSON.stringify(x).slice(0, 700))); };
const TABS = `document.querySelectorAll('.tabs .tab').length`, START = `(()=>{const b=document.querySelector('.ov .brow .pill:not(.ghost)');if(b)b.click();return!document.querySelector('.ov')})()`;
/* chữ của từng phần, gồm cả bảng hướng dẫn */
const intro = `[...document.querySelectorAll('.ov li')].map(e=>e.textContent).join('|')`, words = async () => { const out = [], n = await E(TABS); for (let i = 0; i < n; i++) { await E(`document.querySelectorAll('.tabs .tab')[${i}].click()`); await wait(120); out.push(await E(`['#passage','#qs','.tabs'].map(s=>document.querySelector(s).innerText.replace(/\\s+/g,' ').trim()).join(' ¦ ')`)); } return out; };
const diff = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { const x = a[i] || '', y = b[i] || ''; let k = 0; while (k < x.length && x[k] === y[k]) k++; return [i, x.slice(Math.max(0, k - 30), k + 60), y.slice(Math.max(0, k - 30), k + 60)]; } return null; };
try {
  await size(1440, 900);
  for (const [page, base] of Object.entries(FRAME)) for (const v of ['mock', 'practice', 'inclass']) {
    const T = dataOf(base + v + '.html'), see = async u => { await open(u); await until(TABS + '>0'); await until(`!!document.querySelector('.ov .brow .pill:not(.ghost)')||${v === 'inclass'}`); await wait(200); const i = await E(intro); if (v !== 'inclass') await until(START); await wait(200); return [i, await E(`document.querySelector('.brand').textContent+'|'+document.title`), ...await words()]; };
    live = { title: T.title.split(' (')[0], passages: T.passages }; extra = { teacher: { eloc: T.eloc } };
    const s = v === 'inclass' ? '0000' : 'HS1', a = await see(base + v + '.html?s=' + s), b = await see(`soan/${page}-${v}.html?d=97&s=${s}`); const df = diff(a, b);
    ok(`${page} ${v}: chữ giống hệt đề gốc (${a.length - 2} phần)`, !df && a.length > 2, df); ok(`${page} ${v}: không lỗi, khung còn khớp`, await E(`!__err.length&&!(window.__soan||[]).length`), await E(`[__err,window.__soan]`));
    ok(`${page} ${v}: giữ số đề trên link`, await E(`/[?&]d=97/.test(location.search)&&/soan\\//.test(location.pathname)`), await E('location.href')); await shot(`${page}-${v}`);
    if (v === 'inclass') { ok('room có số đề trong link', await E(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Room');b.click();return document.body.textContent.includes('inclass.html?d=97&s=0000')})()`)); }
    else { const c = calls.filter(x => x[0] === 'student_assignment').at(-1)[1]; ok(`${page} ${v}: đúng mã bài`, c.p_assignment_code === 'tn2627-97-' + (v === 'mock' ? 'Mock' : 'Practice'), c); }
  }
  /* đề ít câu, có gạch chân, vị trí nút và giao diện điện thoại đã chỉnh; tải lại; nộp bài */
  live = { title: 'TN THPT - Đề 98', passages: [{ id: '1', label: 'Tìm <lỗi>', short: 'P1', nop: true, range: [1, 2], groups: [{ kind: 'mcq', step: 'error', title: 'Questions 1-2', lines: ['Fake lead'], items: [1, 2].map(n => [n, 'Fake <b>stem</b> ' + n + ' &amp; co', ['A', 'B', 'C', 'D'].map(l => [l, 'x<u>y</u>' + l])]) }] }], ui: null }; extra = { pos: { pc: { mock: { tools: ['Larger text', 'Smaller text'] } } }, ui: { fs: 'l' } };
  await open('soan/tn-mock.html?d=98&s=HS1'); await until(TABS + '>0'); await until(`!!document.querySelector('.ov .pill')`); const it = await E(intro); ok('hướng dẫn đúng số câu, số phần', /2 câu/.test(it) && /1 phần/.test(it) && /Tìm <lỗi>/.test(it) && !/40 câu|6 phần/.test(it), it); await until(START); await wait(300);
  ok('gạch chân, dấu & hiện đúng', await E(`document.querySelectorAll('.opt u').length===8&&/stem 1 & co/.test(document.querySelector('.qt').textContent)&&!/</.test(document.querySelector('#qs').textContent)`), await E(`document.querySelector('#qs').innerHTML.slice(0,500)`));
  ok('vị trí nút áp cho học sinh', await E(`(()=>{const o=t=>+document.querySelector('#hd .tools [title="'+t+'"]').style.order;return o('Larger text')>0&&o('Larger text')<o('Smaller text')})()`)); await E(`document.querySelectorAll('.opt')[1].click()`); await wait(100); ok('chọn được đáp án', await E(`!!document.querySelector('.opt.sel')`));
  await send('Page.reload'); await until(`!!document.querySelector('form input')`); ok('tải lại: vẫn đúng đề, mã điền sẵn', await E(`document.querySelector('form input').value==='HS1'`)); await E(`document.querySelector('form button').click()`); await until(TABS + '>0');
  await size(430, 780); await open('soan/tn-mock.html?d=98&s=HS1'); await until(TABS + '>0'); await until(START); await wait(300); ok('giao diện điện thoại đã chỉnh áp cho học sinh', await E(`document.body.dataset.phFs==='l'`)); await shot('dien-thoai');
  /* lỗi */
  const say = async (u, re) => { await open(u); await until(`${re}.test((document.querySelector('#m')||{}).textContent)`); return true; };
  ok('sai mã', await say('soan/tn-mock.html?d=98&s=XX', '/not found/')); await shot('loi'); ok('lớp chưa được giao', await say('soan/tn-practice.html?d=98&s=HS2', '/not been assigned/')); ok('link thiếu số đề', await say('soan/tn-mock.html?s=HS1', '/incomplete/')); ok('In-class sai mã giáo viên', await say('soan/tn-inclass.html?d=98&s=abc', '/not accepted/'));
  net = false; ok('mất mạng báo rõ', await say('soan/tn-mock.html?d=98&s=HS1', '/internet/')); net = true; await E(`document.querySelector('form button').click()`); ok('thử lại thì vào được', await until(TABS + '>0'));
  await open('soan/tn-mock.html?d=98&s=0000'); await until(TABS + '>0'); ok('Bảo xem thử Mock bằng 0000', calls.some(c => c[0] === 'teacher_exam' && c[1].p_exam === 98));
} catch (e) { bad++; console.log('✖ ' + e.message); try { console.log(await E(`JSON.stringify([location.href,window.__err,document.body.innerText.slice(0,300)])`)); } catch { /* trang hỏng */ } }
console.log(bad ? bad + ' chỗ sai' : 'Đạt hết'); ch.kill(); srv.close(); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit(bad ? 1 : 0); }, 300);
