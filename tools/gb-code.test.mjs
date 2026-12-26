/* Thử gb-code.js: node --test tools/gb-code.test.mjs */
import test from "node:test"; import assert from "node:assert"; import fs from "node:fs"; import vm from "node:vm";
const SRC = fs.readFileSync(new URL("../gb-code.js", import.meta.url), "utf8");
function page(url) {
  const w = { URL, URLSearchParams, decodeURIComponent, document: { baseURI: url, addEventListener() { }, querySelectorAll: () => [] } };
  w.location = new URL(url); w.history = { state: null, replaceState(a, b, u) { if (u != null) w.location.href = new URL(u, w.location.href).href; } }; w.window = w;
  vm.runInNewContext(SRC, w); return w;
}
const H = "https://x.test/";
test("lấy đúng mã", () => {
  const c = page(H).GBCode.clean;
  for (const v of ["12345678", " 12345678 ", "12345678.", "12345678)", "1234 5678", "1234.5678", "12345678%20", "12345678?zarsrc=31", "12345678 nhé em", "１２３４５６７８", "\u200b12345678", H + "student.html?s=12345678&utm=9", "12345678/IELTS13-Reading-Mock"]) assert.equal(c(v), "12345678", v);
  assert.equal(c("0001."), "0001"); assert.equal(c("0000"), "0000");
  for (const v of ["", null, "teacher", "_=_", ":~:text=abc", "1234567", "123456789", "%"]) assert.equal(c(v), "", String(v));
});
test("sửa địa chỉ dính ký tự thừa, giữ tham số khác", () => {
  assert.equal(page(H + "a/b.html?s=12345678.").location.search, "?s=12345678");
  assert.equal(page(H + "soan/de-mock.html?d=16&s=12345678%20#x").location.href, H + "soan/de-mock.html?d=16&s=12345678#x");
  assert.equal(page(H + "soan/de-mock.html?d=16&amp;s=12345678").location.search, "?d=16&s=12345678");
  assert.equal(page(H + "student.html?s=abc").location.search, "?s=abc");
});
test("trang bài xóa địa chỉ thì vẫn giữ mã, riêng 0000 thì không", () => {
  let w = page(H + "a/b.html?s=12345678"); w.history.replaceState(null, "", "/a/b.html"); assert.equal(w.location.search, "?s=12345678");
  w = page(H + "a/b.html?s=0000"); w.history.replaceState(null, "", "/a/b.html"); assert.equal(w.location.search, "");
  w = page(H + "a/b.html"); w.history.replaceState(null, "", "/a/b.html"); assert.equal(w.location.search, "");
});
