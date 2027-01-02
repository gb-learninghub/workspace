/* Thử bộ đọc Word (exam-import.js) với file thật, chỉ đọc, không ghi gì.
   node tools/check-exam-import.mjs [--only "TN THPT"] <thư mục> [<thư mục>...]
   Kiểm cả việc tự nhận file nào là đề, là key, và khi gộp hai file làm một.
   Mỗi thư mục: tìm cặp "X.docx" và "X - Key.docx". Mã thoát 1 nếu có đề không đạt. */
import './check-nen.cjs';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import http from 'node:http'; import { spawn } from 'node:child_process';
const args = process.argv.slice(2), k = args.indexOf('--only'), only = k >= 0 ? args.splice(k, 2)[1] : '';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', wait = ms => new Promise(r => setTimeout(r, ms));
const pairs = args.flatMap(d => fs.readdirSync(d).map(f => f.normalize('NFC')).filter(f => f.endsWith('.docx') && !f.startsWith('~$') && !/ - Key\.docx$/i.test(f) && f.startsWith(only)).sort().map(f => ({ name: f, de: path.join(d, f), key: path.join(d, f.replace(/\.docx$/, ' - Key.docx')) })));
if (!pairs.length) { console.error('Không thấy file đề nào.'); process.exit(1); }
const js = fs.readFileSync(new URL('../exam-import.js', import.meta.url));
const srv = http.createServer((q, s) => {
  if (q.url === '/') { s.setHeader('Content-Type', 'text/html; charset=utf-8'); return s.end('<!doctype html><meta charset=utf-8><script src="/x.js"></script>'); }
  if (q.url === '/x.js') { s.setHeader('Content-Type', 'text/javascript; charset=utf-8'); return s.end(js); }
  const m = /^\/(de|key)\/(\d+)$/.exec(q.url), f = m && pairs[m[2]] && pairs[m[2]][m[1]];
  if (!f || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.end(fs.readFileSync(f));
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ckim-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
const done = code => { ch.kill(); srv.close(); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit(code); }, 300); };
let port; for (let i = 0; i < 80 && !port; i++) { await wait(250); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* chờ */ } }
if (!port) { console.error('Chrome không khởi động được.'); done(1); await wait(1e6); }
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl), cb = new Map(); let id = 0;
await new Promise(r => { ws.onopen = r; });
ws.onmessage = e => { const m = JSON.parse(e.data); if (cb.has(m.id)) { cb.get(m.id)(m); cb.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { cb.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async expression => { const m = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), r = m.result; if (!r || r.exceptionDetails) throw new Error(JSON.stringify(r ? r.exceptionDetails : m).slice(0, 400)); return r.result.value; };
await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/` });
for (let i = 0; i < 40 && !(await run('!!window.GBExamImport')); i++) await wait(100);

let ok = 0;
for (let i = 0; i < pairs.length; i++) {
  const bad = await run(`(async()=>{const X=GBExamImport,get=async u=>{const r=await fetch(u);if(!r.ok)throw Error('thiếu file '+u.split('/')[1]);return X.readDocx(await r.arrayBuffer())};
    try{const A=await get('/de/${i}'),B=await get('/key/${i}'),d=X.parse('tn',A,B),a=X.split('tn',A),b=X.split('tn',B),c=X.split('tn',[...A,...B]),out=X.issues(d).filter(x=>x.block).map(x=>(x.n?'câu '+x.n+': ':'')+x.text);
      if(!a.de||a.key)out.push('không nhận ra file đề');if(b.de||!b.key)out.push('không nhận ra file key');if(!c.de||!c.key||JSON.stringify(X.parse('tn',c.de,c.key))!==JSON.stringify(d))out.push('gộp một file thì đọc khác');
      const shape=d.parts.map(p=>p.label.replace(/ \\d$/,'')+' '+p.qs.length).sort().join(', ');if(shape!=='Sắp xếp 5, Điền câu 5, Điền từ 6, Điền từ 6, Đọc hiểu 10, Đọc hiểu 8')out.push('chia phần: '+shape);
      d.parts.forEach(p=>{const t=p.paras.map(x=>x.h).join(' ');p.qs.forEach(q=>{if(p.mode==='cloze'&&!t.includes('('+q.n+')'))out.push('câu '+q.n+': bài đọc không có chỗ trống');if(q.opts.some(o=>X.plain(o).length>260))out.push('câu '+q.n+': lựa chọn quá dài');if(!q.exp)out.push('câu '+q.n+': không có giải thích');if(p.mode!=='cloze'&&!X.plain(q.stem))out.push('câu '+q.n+': thiếu đề câu')})});
      d.parts.forEach(p=>[p.title,p.lead,...p.paras.map(x=>x.h),...p.qs.flatMap(q=>[q.stem,...q.opts])].forEach(h=>{if(X.cleanHtml(h)!==h)out.push('cleanHtml làm đổi chữ: '+h.slice(0,80))}));
      return out}catch(e){return['lỗi '+e.message]}})()`);
  if (bad.length) console.log(pairs[i].name + ': ' + bad.slice(0, 6).join(' | ')); else ok++;
}
const broken = await run(`(async()=>{const X=GBExamImport,enc=s=>new TextEncoder().encode(s),full=new Uint8Array(await(await fetch('/de/0')).arrayBuffer());
  const noDoc=new Uint8Array(22);noDoc.set([0x50,0x4b,5,6]);const out=[];
  for(const [n,b] of [['chữ thường',enc('day khong phai file Word '.repeat(5))],['trống',new Uint8Array(0)],['zip không có document',noDoc],['zip cụt',full.slice(0,full.length>>1)]]){try{await X.readDocx(b.buffer);out.push(n+' không báo lỗi')}catch(e){if(e.message!=='not_docx')out.push(n+': '+e.message)}}return out})()`);
broken.forEach(x => console.log('File hỏng: ' + x));
console.log(`đạt ${ok}/${pairs.length}, file hỏng ${broken.length ? 'CHƯA ĐÚNG' : 'báo đúng'}`);
ws.close(); done(ok === pairs.length && !broken.length ? 0 : 1);
