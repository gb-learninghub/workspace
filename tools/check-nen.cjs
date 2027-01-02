/* Phần nền của mọi bài kiểm có mở Chrome ngầm (dòng import đầu tiên của tools/check-*.mjs):
   Bài kiểm bị ngắt kiểu gì (Ctrl C, hết giờ, kill, kể cả kill -9) thì Chrome của nó cũng tắt theo. Trước 02/01/2027 không có phần này,
      Chrome sót lại chạy ngầm nhiều ngày, 41 cái chiếm 3,4GB RAM. */
const cp = require('child_process'), kids = new Set();
const spawn = cp.spawn;
cp.spawn = function (cmd, args) {
  const c = spawn.apply(this, arguments);
  if (c.pid && Array.isArray(args) && args.some(a => /^--headless/.test(a))) {
    kids.add(c); c.on('exit', () => kids.delete(c));
    /* người canh: chạy riêng, 3 giây xem một lần, bài kiểm không còn thì tắt Chrome; Chrome tắt trước thì thôi canh */
    spawn('/bin/sh', ['-c', 'while kill -0 $1 2>/dev/null; do kill -0 $2 2>/dev/null || exit 0; sleep 3; done; kill $2 2>/dev/null; sleep 3; kill -9 $2 2>/dev/null', 'canh', String(process.pid), String(c.pid)], { detached: true, stdio: 'ignore' }).unref();
  }
  return c;
};
for (const [s, n] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(s, () => process.exit(n));
process.on('exit', () => { kids.forEach(c => { try { c.kill(); } catch { /* đã tắt */ } }); });
require('module').syncBuiltinESMExports();
