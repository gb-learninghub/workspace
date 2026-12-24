# Soạn đề, bước 1: soạn và lưu nháp

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trong trang Học liệu, Bảo thả file đề và file key TN THPT, xem, sửa, tự lưu nháp và mở lại được; học sinh không thấy gì.

**Architecture:** Ba file JS mới, mỗi file một việc: đọc Word thành dữ liệu đề (`exam-import.js`), đọc ghi nháp trên Supabase (`exam-store.js`), màn hình soạn (`exam-editor.js`). `library.html` chỉ nạp chúng khi mở Soạn đề. Nháp nằm ở bảng mới `exam_docs`, chưa đụng tới `assignments`, `library_items`, `bank_sync`.

**Tech Stack:** HTML/JS thuần, không build; Supabase JS v2; `node --test`; Chrome ngầm qua CDP như `tools/check-inclass.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-24-soan-de-trong-hoc-lieu-design.md`

**Bản nháp giao diện Bảo đã chốt:** `../Xem thu/Soan de/src.html`, ngoài repo (phần đọc Word và màn hình soạn chạy được, đã qua 50 đề 2027). Lấy lại hành vi và giao diện từ đây.

## Global Constraints

- Bước này không ghi vào `assignments`, `assignment_keys`, `assignment_classes`, `library_items`, `week_materials`; không sửa hàm hay trigger đang có.
- `exam_docs`: chỉ `is_teacher()` đọc và ghi.
- Không đưa đề thật, đáp án thật, file Word của Bảo vào repo (repo công khai). Dữ liệu thử trong repo là chữ giả.
- Cỡ chữ chỉ 12, 13, 14, 15, 16, 18, 20px; ô nhập từ 16px. Không tím. Khung bo 10px, ô nhập 6px, nền `#F3F2EF`, nút chính đen.
- Cửa sổ dùng khung `.dlg > .card > h2 ... .acts` của `lms-dlg.js`; pill dùng lớp có sẵn của `lms-pill.css`; icon lấy từ `lms-icons.js`. Không có hình cây bút.
- Máy tính: trang không cuộn, chỉ cuộn trong khung bài đọc và khung câu hỏi. Kiểm ở 1440px và 430px.
- Sửa file nào thì tăng `?v=` của file đó ở mọi trang gọi nó.
- Chưa có Xem như học sinh, Đăng, dẫn chứng gửi In-class: không hiện nút chưa dùng được. Gắn dẫn chứng vào nháp thì có.
- Mỗi commit kết bằng dòng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Chỉ `git add` đúng file của task. Chưa `git push` cho tới Task 5.

## Review Focus

- Thả nhầm hai ô (key vào ô đề, đề vào ô key): báo rõ file nào sai chỗ, không mở ra đề trống. (Task 1)
- File `.doc`, PDF đổi đuôi thành `.docx`, file Word hỏng: báo không đọc được kèm tên file, trang vẫn dùng tiếp được. (Task 1)
- Dán chữ có định dạng, hoặc nháp chứa thẻ HTML lạ (`<img onerror>`, `<script>`): chỉ còn chữ, đậm, nghiêng, gạch chân, xuống dòng. (Task 1, 4)
- Mất mạng lúc đang gõ rồi tải lại trang: chữ vừa gõ còn, có mạng thì lưu lên. (Task 3, 4)
- Mở một đề ở hai máy: máy lưu sau được báo và chọn, không ghi đè âm thầm. (Task 3, 4)

## Dữ liệu dùng chung giữa các task

```js
// Chữ có định dạng (html) chỉ gồm b, i, u, br và mark[data-q]
ExamDoc = { v: 1, parts: [Part], files: { de: string, key: string } }
Part = { label: string, lead: string, title: string, mode: 'cloze' | 'order' | 'read', paras: [{ h: html, src: boolean }], qs: [Question] }
Question = { n: number, stem: html, opts: [html, html, html, html], key: 'A'|'B'|'C'|'D'|'', exp: string, ev: string, clash: string }
Issue = { part: number, n?: number, field: 'title'|'key'|'clash'|'opts'|'exp'|'count', block: boolean, text: string }
```

`mode`: không có bài đọc là `order`; có bài đọc và câu có đề dẫn là `read` (đánh số đoạn, có dẫn chứng); còn lại là `cloze`.

---

### Task 1: Đọc file Word thành dữ liệu đề

**Files:**
- Create: `exam-import.js`
- Create: `tools/exam-import.test.mjs`
- Create: `tools/check-exam-import.mjs`

**Interfaces:**
- Produces: `window.GBExamImport` (và `globalThis` khi chạy trong Node):
  - `readDocx(buf: ArrayBuffer) -> Promise<Para[]>`, `Para = { t: string, s: string[], c: boolean }` (`s[i]` là kiểu của ký tự thứ i, ghép từ `b`, `i`, `u`; `c` là canh giữa). Lỗi ném `Error('not_docx')`.
  - `parse(format: 'tn', de: Para[], key: Para[]) -> ExamDoc`. Lỗi ném `Error('de_is_key' | 'key_is_de' | 'de_empty' | 'key_empty')`.
  - `issues(doc: ExamDoc) -> Issue[]`
  - `cleanHtml(html: string) -> html`, chạy được không cần DOM.
  - `FORMATS: { TN: 'tn' }`, chương trình không có ở đây là "Chưa mở".

- [ ] **Step 1: Viết test hỏng** trong `tools/exam-import.test.mjs`, nạp `exam-import.js` bằng `node:vm`. Dựng đề giả 6 phần, 40 câu bằng hàm `para(text, style)`, chữ kiểu "Option 1A". Các test và điều phải đúng:

```js
test('chia phần, câu, lựa chọn', () => {
  assert.deepEqual(doc.parts.map(p => [p.label, p.mode, p.qs.length]),
    [['Điền từ 1','cloze',6],['Điền từ 2','cloze',6],['Sắp xếp','order',5],['Điền câu','cloze',5],['Đọc hiểu 1','read',8],['Đọc hiểu 2','read',10]]);
  assert.deepEqual(doc.parts.flatMap(p => p.qs).map(q => q.n), Array.from({ length: 40 }, (_, i) => i + 1));
});
test('bốn lựa chọn cùng dòng (tab), hai dòng, bốn dòng đều tách như nhau', ...);   // opts = ['Option 1A', ..., 'Option 1D']
test('"class 11A." trong câu sắp xếp không bị coi là lựa chọn A', ...);
test('dòng dẫn có "Questions 1–6." ở đầu vẫn nhận là phần mới', ...);
test('giữ gạch chân, in đậm giữa câu; câu đậm toàn bộ thì bỏ đậm', ...);              // paras[1].h chứa '<u>...</u>', stem không có <b> bao hết
test('dòng "(Adapted from ...)" có src = true và không tính là đoạn', ...);
test('key đọc được cả ba kiểu', ...);   // "12.C" · "Câu 31. B – Đoạn 1." · bảng "Câu 1" ... "Câu 10" rồi "B" ... "C"
test('bảng và lời giải lệch nhau thì ghi clash', ...);    // q.key = chữ ở lời giải, q.clash = chữ ở bảng
test('thả nhầm hai ô', () => { assert.throws(() => parse('tn', KEY, DE), /de_is_key/); assert.throws(() => parse('tn', DE, DE), /key_is_de/); });
test('cleanHtml', () => { assert.equal(cleanHtml('<p onclick=x><b>a</b><img src=x onerror=y><script>z</script> &lt;c&gt;</p>'), '<b>a</b> &lt;c&gt;'); });
test('issues chặn đăng', ...);     // thiếu key, thiếu lựa chọn, clash, số câu nhảy → block: true
test('issues chỉ nhắc', ...);      // thiếu tiêu đề, thiếu giải thích, giải thích đúng dạng /^Đoạn \d+\.?$/ mà chưa có ev → block: false
```

- [ ] **Step 2: Chạy** `node --test tools/exam-import.test.mjs`. Phải hỏng vì chưa có `exam-import.js`.
- [ ] **Step 3: Viết `exam-import.js`.** Lấy cách tách của bản nháp (`docx`, `html`, `parseDe`, `parseKey`, `issues`), đổi theo kiểu dữ liệu ở trên. Nhận file sai chỗ: file đề có từ 30 dòng "Câu N. X" trở lên và không có dòng "Question N" là `de_is_key`; file key có từ 30 dòng "Question N" kèm lựa chọn và không có đáp án nào là `key_is_de`.
- [ ] **Step 4: Chạy lại** `node --test tools/exam-import.test.mjs`. Mọi test qua.
- [ ] **Step 5: Viết `tools/check-exam-import.mjs <thư mục>`**: tìm cặp `X.docx` và `X - Key.docx`, mở Chrome ngầm, đưa từng cặp qua `readDocx` và `parse`. In một dòng cho mỗi đề có `issues` với `block: true`, có câu trống trong bài đọc cloze mà bài không chứa `(n)`, hoặc có lựa chọn dài hơn 260 ký tự; dòng cuối `đạt N/M`. Mã thoát 1 nếu N < M. Kèm ba file hỏng dựng trong bộ nhớ (chữ thường, zip không có `word/document.xml`, zip cụt): cả ba phải ném `not_docx`.
- [ ] **Step 6: Chạy với file thật của Bảo** (chỉ đọc):

```bash
node tools/check-exam-import.mjs "../Global Success 12/Ôn tập cuối kì 01/TN THPT/50 đề thi thử 2027"
```

Phải in `đạt 50/50`. Chạy tiếp cho `"../Global Success 12/Tuần 06"` đến `"Tuần 14"`, chỉ lấy file có tên bắt đầu bằng `TN THPT` (tham số `--only "TN THPT"`): mỗi thư mục `đạt 1/1`. Đề nào không đạt thì sửa cách đọc và thêm test giả cho đúng kiểu đó, không sửa file của Bảo.
- [ ] **Step 7: Commit** ba file: `Soạn đề: đọc file đề và key TN THPT từ Word`.

### Task 2: Bảng nháp trên Supabase

**Files:**
- Create: `supabase/migrations/2026-12-24-exam-docs.sql`

**Interfaces:**
- Produces: bảng `public.exam_docs`: `id bigserial`, `program text`, `group_label text`, `group_order int`, `part text default ''`, `format text`, `draft jsonb`, `rev int default 1`, `published_at timestamptz`, `created_at`, `updated_at`; unique `(program, group_label, part)`. Đề không chia kỹ năng (TN) để `part` = `''`.

- [ ] **Step 1: Viết migration.** `program` theo `check (program ~ '^[A-Z0-9]{1,12}$')` như `library_items`; bật RLS; policy đọc, thêm, sửa cho `authenticated` với `is_teacher()`; policy xóa thêm điều kiện `published_at is null`; `revoke all ... from anon`; trigger `before update` gọi `public.touch_updated_at()` có sẵn. Các cột `live`, bảng `exam_versions`, cột `auto_assign` để dành cho bước Đăng.
- [ ] **Step 2: Áp migration** `exam_docs` lên project `bumaiagvgpewhvczgwio`. Chỉ thêm bảng mới. Chỉ làm sau khi Bảo đã duyệt kế hoạch này.
- [ ] **Step 3: Kiểm quyền**, tất cả trong giao dịch rồi `rollback`:
  - vai `anon`: `select` bị từ chối.
  - vai `authenticated` với `sub` không phải giáo viên: `select` ra 0 dòng, `insert` bị từ chối.
  - vai `authenticated` với `sub` lấy từ bảng `teachers`: thêm, sửa, đọc được; xóa dòng có `published_at` ra 0 dòng.
  - thêm trùng `(program, group_label, part)`: lỗi unique `23505`.
- [ ] **Step 4: Chạy bộ kiểm bảo mật của Supabase** (`get_advisors`, loại security): không có cảnh báo mới nhắc tới `exam_docs`.
- [ ] **Step 5: Commit** migration: `Soạn đề: bảng exam_docs chỉ giáo viên đọc ghi`.

### Task 3: Lưu, mở lại, chống mất và chống ghi đè

**Files:**
- Create: `exam-store.js`
- Create: `tools/exam-store.test.mjs`

**Interfaces:**
- Consumes: bảng `exam_docs` (Task 2), kiểu `ExamDoc`.
- Produces: `window.GBExamStore.create(client, storage) -> store`:
  - `list() -> Promise<[{ id, program, group_label, group_order, part, published_at, updated_at }]>`, không kéo `draft`.
  - `open(id) -> Promise<{ row, doc, local: boolean }>`, `local` là đang dùng bản giữ tạm trên máy.
  - `add({ program, group_label, group_order, part, format, doc }) -> Promise<{ id, rev }>`, trùng chỗ ném `Error('slot_taken')`.
  - `save(id, doc)`: ghi ngay vào `storage` khóa `gb_exam:<id>`, gửi lên sau 1200ms không có lần gọi mới.
  - `flush() -> Promise<void>`, `takeTheirs(id) -> Promise<ExamDoc>`, `keepMine(id) -> Promise<void>`, `remove(id) -> Promise<void>`.
  - `onState(fn)`, `fn('saving' | 'saved' | 'offline' | 'conflict')`.

- [ ] **Step 1: Viết test hỏng** với client giả trong bộ nhớ và đồng hồ giả của `node:test`:

```js
test('gõ liên tục chỉ gửi một lần sau 1200ms', ...);                 // 5 lần save → client nhận 1 lần update
test('update luôn kèm rev đang giữ và tăng rev', ...);               // where id=7 and rev=3 → set rev=4
test('mất mạng: báo offline, giữ bản tạm, thử lại 4s, 8s, tối đa 30s', ...);
test('tải lại khi còn bản tạm cùng rev: open trả bản tạm, local = true, rồi gửi lên', ...);
test('bản tạm cũ rev hơn server: báo conflict, chưa bỏ bản nào', ...);
test('máy khác đã lưu (update trúng 0 dòng): báo conflict, ngừng tự gửi', ...);
test('takeTheirs bỏ bản tạm; keepMine ghi đè bằng rev mới nhất', ...);
test('lưu xong thì xóa bản tạm, trừ khi đã gõ thêm trong lúc gửi', ...);
test('add trùng chỗ (23505) ném slot_taken', ...);
test('storage đầy hoặc bị chặn vẫn lưu lên server', ...);
```

- [ ] **Step 2: Chạy** `node --test tools/exam-store.test.mjs`. Phải hỏng vì chưa có file.
- [ ] **Step 3: Viết `exam-store.js`.** Bản tạm lưu `{ rev, doc, at }`. Hết phiên đăng nhập tính như `offline`, không xóa bản tạm.
- [ ] **Step 4: Chạy lại.** Mọi test qua.
- [ ] **Step 5: Commit**: `Soạn đề: tự lưu nháp, giữ bản tạm khi mất mạng, báo khi hai máy cùng sửa`.

### Task 4: Màn hình soạn trong Học liệu

**Files:**
- Create: `exam-editor.js`, `exam-editor.css`
- Create: `tools/check-exam-editor.mjs`
- Modify: `library.html` (nút Soạn đề cạnh `#btn-add`, `<section id="soan" hidden>` trong `<main>`, tăng `library.js?v=`)
- Modify: `library.js` (`load`, `viewGroups`, `renderKho`, `wire`)

**Interfaces:**
- Consumes: `GBExamImport` (Task 1), `GBExamStore.create` (Task 3).
- Produces: `window.GBExamEditor.mount(root, { client, programs, taken, defGroups, onExit, onChange }) -> { start(program), open(id), leave() -> Promise<boolean> }`. `taken(program, group_label, part) -> boolean` cho biết chỗ đó đã có bài trong kho. `library.js` tự nạp các file `exam-*` khi cần.

Hành vi:

- Địa chỉ `library.html#soan` là màn hình thả file, `#soan=<id>` là đề đang soạn. Nút lùi của trình duyệt về kho. Mở Soạn đề thì ẩn khung kho, đầu trang ghi "Soạn đề" hoặc tên đề.
- Thả file: ô Chương trình (chọn sẵn chương trình đang xem, trừ khi chưa mở; chương trình chưa có trong `FORMATS` ghi "Chưa mở" và không chọn được), ô Đề (số nhỏ nhất lớn hơn mọi đề đã có trong kho và nháp của chương trình đó; hiện là Đề 16), hai khung thả file, nút Đọc file. Chỗ đã có bài hoặc nháp: báo "Đề 16 đã có, chọn số khác".
- Đọc xong thì tạo nháp ngay rồi chuyển sang `#soan=<id>`.
- Soạn: như bản nháp đã chốt, trừ các nút chưa làm ở bước này. Trạng thái cạnh tên đề: "Đang lưu", "Đã lưu", "Chưa lưu, chờ mạng".
- Hai máy cùng sửa: cửa sổ "Đề đã sửa ở máy khác", nút "Lấy bản máy kia" và "Giữ bản máy này", ghi rõ bản nào sẽ mất.
- Nút "Đổi file" thay toàn bộ nội dung nháp, hỏi trước. Nút "Xóa nháp" hỏi trước, ghi rõ không lấy lại được.
- Kho: đề nháp hiện một hàng trong nhóm Đề của nó, tên như `TN THPT 16`, nhãn "Nháp" (`.tag`), nút "Soạn tiếp". Nhóm chưa có thì tự thêm. Không tính vào số phần, không bật nút Giao, Đã giao. `list()` lỗi thì kho vẫn hiện như thường.
- Điện thoại: hai khung xếp dọc, sửa được chữ và đáp án.

Câu báo lỗi:

| Mã | Câu hiện |
|---|---|
| `not_docx` | `<tên file>` không phải file Word (.docx). |
| `de_is_key` | Ô File đề đang là file key. |
| `key_is_de` | Ô File key đang là file đề. |
| `de_empty` | Không thấy câu hỏi nào trong file đề. |
| `key_empty` | Không thấy đáp án nào trong file key. |

- [ ] **Step 1: Viết `tools/check-exam-editor.mjs`**, chạy `library.html` thật trên Chrome ngầm với server file cục bộ, chặn mọi mạng ngoài, thay client Supabase bằng bản giả trong bộ nhớ (có `exam_docs`, `library_items`, `app_settings`, giáo viên đã đăng nhập). File Word giả dựng ngay trong script. Kiểm:
  1. Bấm Soạn đề ở thẻ V-ACT & TN THPT: chương trình là TN THPT, số đề là số kế tiếp.
  2. Thả hai file, Đọc file: có 6 tab, 40 câu, địa chỉ thành `#soan=<id>`, `exam_docs` có một dòng.
  3. Đổi đáp án câu 24, gõ tiêu đề, dán HTML có `<img onerror>`: chờ lưu, tải lại trang, cả ba còn đúng và không có thẻ `img`.
  4. Gắn dẫn chứng câu 23, bỏ dẫn chứng: `mark` có rồi hết.
  5. Tắt mạng giả, gõ, tải lại, bật mạng: chữ còn, trạng thái về "Đã lưu".
  6. Tăng `rev` ở server giả rồi gõ: hiện cửa sổ hai máy, mỗi nút cho đúng bản.
  7. Về kho: hàng Nháp ở Đề 16, nút Giao của Đề 16 vẫn tắt; bấm Soạn tiếp mở lại đúng đề.
  8. Xóa nháp: hàng mất, dòng ở server mất.
  9. Nháp có sẵn `draft` chứa `<script>`: mở ra không chạy, chỉ còn chữ.
  10. Ở 1440x900 trang không cuộn; ở 430px không tràn ngang.
  11. Không lần nào client giả nhận lệnh ghi vào bảng khác `exam_docs`.
  12. Không có lỗi JS. Khi chưa bấm Soạn đề thì trang không nạp file `exam-*` nào.
- [ ] **Step 2: Chạy** `node tools/check-exam-editor.mjs`. Phải hỏng ở mục 1.
- [ ] **Step 3: Viết `exam-editor.js`, `exam-editor.css`, sửa `library.html`, `library.js`.** Mọi chữ có định dạng đi qua `cleanHtml` trước khi đưa vào trang và trước khi lưu.
- [ ] **Step 4: Chạy lại.** 12 mục qua. Chạy thêm eslint `no-undef` cho bốn file js đã tạo, sửa.
- [ ] **Step 5: Xem hình** chụp ở 1440px và 430px: màn hình thả file, ba kiểu phần, cửa sổ hai máy, hàng Nháp trong kho. So với bản nháp đã chốt, sửa chỗ lệch.
- [ ] **Step 6: Commit**: `Học liệu: Soạn đề từ file Word, sửa trên trang, tự lưu nháp`.

### Task 5: Đưa lên web và thử thật

**Files:**
- Modify: `CLAUDE.md` (mục Kho Học liệu: Soạn đề là gì, dữ liệu ở `exam_docs`, ba file `exam-*`, cách chạy bộ kiểm, bước nào chưa làm)

- [ ] **Step 1: Chạy lại toàn bộ:** `node --test tools/exam-import.test.mjs tools/exam-store.test.mjs`, `node tools/check-exam-editor.mjs`, `node tools/check-exam-import.mjs` với thư mục 50 đề. Tất cả qua.
- [ ] **Step 2: Soát repo:** `git status --short` không có file Word, không có đề thật trong các file mới; không lẫn các file chưa theo dõi có từ trước (`cz.png`, `ac08/w15/`...).
- [ ] **Step 3: Commit `CLAUDE.md`, thêm bản thiết kế và kế hoạch, rồi `git push`** (không dùng `--no-verify`).
- [ ] **Step 4: Thử trên trang thật** sau khi GitHub Pages cập nhật, bằng phiên giáo viên Bảo đã đăng nhập: tạo nháp từ một cặp đề 2027, sửa, tải lại, mở ở máy thứ hai. Đọc Supabase xác nhận chỉ `exam_docs` có thêm dòng, số dòng `assignments`, `library_items`, `assignment_classes` không đổi. Không vào được phiên giáo viên thì báo rõ phần này chưa thử và nhờ Bảo bấm.
- [ ] **Step 5: Xóa nháp thử**, trừ khi Bảo muốn giữ. Báo Bảo xem trước khi lập kế hoạch bước 2.
