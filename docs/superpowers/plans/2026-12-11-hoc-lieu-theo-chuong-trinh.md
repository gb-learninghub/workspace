# Học liệu theo chương trình Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang `library.html` riêng: kho bài theo Chương trình → Nhóm → Bài, chọn trong kho rồi giao cho lớp.

**Architecture:** Bảng mới `library_items` trỏ tới `assignments` (bài Mock/Practice/Lesson/bài tập) hoặc giữ `url` cho In-class (slide, vốn nằm ở `week_materials`, không có dòng `assignments`). Giao bài dùng lại RPC `assign_assignment_bulk` + logic `saveClassDates`; slide ghi `week_materials` như hộp "Giao theo khối" hiện nay. Màn `#lib` cũ trong `index.html` giữ nguyên làm mục "Theo tuần (cũ)".

**Tech Stack:** HTML/JS thuần, không build; Supabase JS v2 (CDN); GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-11-hoc-lieu-theo-chuong-trinh-design.md`

## Global Constraints

- Cỡ chữ chỉ 12, 13, 14, 15, 16, 18, 20px; ô nhập ≥16px; không 17px.
- Mọi `<script>`/`<link>` có `?v=N`; sửa file nào tăng `v` ở mọi trang gọi nó.
- Menu chỉ sửa ở `nav.js`, rồi tăng `nav.js?v=` ở mọi trang.
- Mobile ≤640px nav đen trên cùng (`body>#lms-nav`), tablet nav dưới.
- Không đổi `student.js`, `practice_open`, `student_portal`, chấm điểm, key, `mock-track.js`, `inclass-room.js`.
- Không dời file `<lớp>/w<số>/`.
- `library_items` RLS: chỉ `is_teacher()` đọc/ghi.
- Kho chỉ hiện bài có `assignments.is_active = true`.
- Mã chương trình: `GS8`, `GS9`, `GS10`, `GS11`, `GS12`, `TN`, `DGNL`, `IE`, `TO`, `GT`.
- Không ghi khoá bí mật vào repo.
- Sau mỗi task: `npx eslint --no-eslintrc --env browser,es2022 --rule 'no-undef:error' <file.js>` (globals: `supabase`, `lucide`, `LMS`).

## Review Focus

- Học viên (không phải giáo viên) gọi `select * from library_items`: phải trả 0 dòng / lỗi quyền.
- Bài trong kho bị tắt (`is_active=false`): không hiện trong kho, không giao được.
- Giao một Practice có ngày học không trùng buổi thật của lớp: `session_dates` của lớp đó phải rỗng (giống `saveClassDates`).
- Bỏ tick một bài trong nhóm rồi giao: bài đó không có dòng `assignment_classes` mới.
- Thêm cùng một bài vào kho hai lần: bị chặn (unique), báo dễ hiểu.

---

### Task 1: Bảng `library_items` + RLS

**Files:**
- Create: `supabase/migrations/2026-12-11-library-items.sql` (bản lưu, chạy qua Supabase MCP `apply_migration`)

**Interfaces:**
- Produces: bảng `library_items(id bigserial pk, program text not null, group_label text not null, group_order int default 0, part text not null, part_order int default 0, assignment_id bigint null references assignments(id) on delete cascade, url text null, title text null, created_at timestamptz default now())`, check `(assignment_id is not null) <> (url is not null)`, unique `(assignment_id)` where not null, unique `(program, group_label, url)` where url not null, check `program in (...)` theo danh sách Global Constraints. RLS bật, policy all cho `is_teacher()`.

- [ ] **Step 1:** Kiểm kiểu `assignments.id` (`list_tables`) để khớp kiểu khoá ngoại.
- [ ] **Step 2:** Viết file SQL, chạy `apply_migration` tên `library_items`.
- [ ] **Step 3: Kiểm** bằng `execute_sql`: insert một dòng có cả `assignment_id` và `url` → lỗi check; insert trùng `assignment_id` → lỗi unique; `set role anon; select count(*) from library_items` → 0 hoặc lỗi quyền; xoá các dòng thử.
- [ ] **Step 4:** `get_advisors` (security) không báo bảng mới thiếu RLS.
- [ ] **Step 5:** Commit file SQL.

### Task 2: Trang `library.html` hiện kho (chỉ đọc) + menu

**Files:**
- Create: `library.html`, `library.js`
- Modify: `nav.js` (mục Học liệu → `library.html`), mọi trang gọi `nav.js` (tăng `?v=`), `index.js:382,393` (link "Học liệu tuần này" → `library.html`)

**Interfaces:**
- Consumes: bảng Task 1; `LMS` trong `lms.js` (client, kiểm giáo viên, `friendlyError`).
- Produces trong `library.js`: `loadKho(): Promise<Item[]>` với `Item = {id, program, group_label, group_order, part, part_order, assignment_id, url, title, asg: {code, name, kind, page_path, is_active}|null}`; `groupKho(items): {program: [{label, order, items}]}` sắp theo `group_order`, `part_order`; `renderKho()`.

- [ ] **Step 1:** Dựng `library.html` theo khung `classes.html` (head, CSS, `lms.js`, `nav.js`, kiểm giáo viên), thân gồm thanh tab chương trình `#kho-tabs`, danh sách `#kho-list`, nút "Thêm vào kho", link "Theo tuần (cũ)" → `index.html#lib`.
- [ ] **Step 2:** `loadKho` lấy `library_items` kèm `assignments(assignment_code,assignment_name,kind,page_path,is_active)`; bỏ dòng có `asg && !asg.is_active`.
- [ ] **Step 3:** `renderKho`: tab chương trình (chỉ chương trình có bài, mặc định tab đầu), mỗi nhóm là một khối gập mở có tên nhóm và số bài; mở ra thấy từng bài: phần, tên (bỏ tiền tố/loại như bảng Học liệu), nút xem trước (mở `page_path` với `?s=0000` hoặc `url`).
- [ ] **Step 4:** `nav.js` đổi href mục Học liệu; tăng `nav.js?v=` ở mọi trang; đánh dấu mục active khi ở `library.html`.
- [ ] **Step 5:** eslint `library.js`, `nav.js`, `index.js`.
- [ ] **Step 6: Kiểm trình duyệt:** `preview_start lms-local`, mở `/library.html` ở 1440px: menu đúng, chèn tạm 2 dòng thử vào `library_items` → hiện đúng tab/nhóm/thứ tự; dòng của bài `is_active=false` không hiện; xoá dòng thử. Chụp màn hình.
- [ ] **Step 7:** Commit.

### Task 3: Thêm bài vào kho

**Files:**
- Modify: `library.html` (hộp `#dlg-add`), `library.js`

**Interfaces:**
- Consumes: `loadKho`, `renderKho`.
- Produces: `addToKho({program, group_label, group_order, part, part_order, assignment_id?, url?, title?}): Promise<{error?}>`; `suggestFor(pathOrCode): {program, group_label, part}` (chỉ gợi ý).

- [ ] **Step 1:** Hộp thêm: chọn bài có sẵn trong `assignments` (ô tìm theo mã/tên, chỉ bài active chưa có trong kho) hoặc dán link In-class (`url` + tiêu đề); chọn chương trình; nhóm (chọn nhóm có sẵn của chương trình hoặc gõ mới, kèm số thứ tự); phần (danh sách gợi ý theo chương trình từ bảng trong spec, gõ tự do được).
- [ ] **Step 2:** `suggestFor` điền sẵn: `ielts/w13/ielts08-listening-mock.html` → `IE`, `Đề 08`, `Listening · Mock`; `ac12-tn-14` → `TN`, `Đề 14`; `toeic10` → `TO`, `Đề 10`; còn lại để trống.
- [ ] **Step 3:** Lỗi unique (mã `23505`) báo "Bài này đã có trong kho." Sửa và xoá một dòng kho (không xoá bài thật).
- [ ] **Step 4:** eslint `library.js`.
- [ ] **Step 5: Kiểm trình duyệt:** thêm một bài IELTS thật vào kho → hiện ở tab IE; thêm lại → báo trùng; xoá dòng kho → bài trong `assignments` còn nguyên.
- [ ] **Step 6:** Commit.

### Task 4: Giao từ kho

**Files:**
- Modify: `library.html` (hộp `#dlg-assign`), `library.js`

**Interfaces:**
- Consumes: `groupKho`; RPC `assign_assignment_bulk(p_assignment_code, p_class_codes, p_class_prefix, p_week_start, p_due_at)`; bảng `sessions`, `assignment_classes`, `week_materials`, `classes`.
- Produces: `assignGroup({items, classIds, weekStart, dates, dueAt}): Promise<{error?, given:number}>`; `saveClassDates(assignmentId, classIds, dates)` chép nguyên logic từ `index-lib.js:672`.

- [ ] **Step 1:** Nút "Giao" trên mỗi nhóm mở hộp: các bài của nhóm có ô tick, mặc định tick hết; chọn lớp (lớp chưa lưu trữ); chọn tuần (mặc định tuần này); chọn ngày trong tuần (tuỳ chọn); hạn nộp chỉ hiện khi có bài `kind=homework`.
- [ ] **Step 2:** `assignGroup`: với mỗi bài tick có `assignment_id` gọi `assign_assignment_bulk` rồi `saveClassDates`; bài là `url` (In-class) thì insert `week_materials` `{kind:'slide', title, url, week_start, class_ids, session_dates}`; bài bỏ tick không đụng tới.
- [ ] **Step 3:** Báo kết quả "Đã giao N bài cho M lớp."; lỗi dùng `LMS.friendlyError`.
- [ ] **Step 4:** eslint `library.js`.
- [ ] **Step 5: Kiểm** với lớp thử (`00.` …): giao một nhóm IELTS, bỏ tick In-class → `assignment_classes` có Mock và Practice cho lớp thử, `week_materials` không có slide; chọn ngày không có buổi học → `session_dates` rỗng; học viên lớp thử thấy bài ở `student.html`. Gỡ giao sau khi kiểm.
- [ ] **Step 6:** Commit.

### Task 5: Đăng ký bài mới vào kho luôn + tài liệu

**Files:**
- Modify: `index-lib.js` (`registerAsgFile`, nhận thêm `opt.kho`), `index.html` (tăng `index-lib.js?v=`), `CLAUDE.md` (mục tự đăng ký bài), `.claude/skills/ielts-de-moi/SKILL.md` (bước 8)

**Interfaces:**
- Consumes: bảng Task 1.
- Produces: `registerAsgFile(file, opt)` với `opt.kho = {program, group_label, group_order, part, part_order}` thì sau khi tạo `assignments` insert `library_items`; không có `opt.kho` thì như cũ.

- [ ] **Step 1:** Thêm nhánh `opt.kho` vào `registerAsgFile`; lỗi kho không chặn việc đăng ký bài, chỉ báo "Đã đăng ký bài nhưng chưa thêm vào kho".
- [ ] **Step 2:** Ở `library.html`, hộp thêm (Task 3) có thêm lựa chọn "Đăng ký file mới": chọn file, gọi đăng ký rồi thêm kho trong một lần (dùng lại logic đăng ký qua một hàm chung, không chép hai nơi; nếu phải tách hàm khỏi `GBL_LIB` thì đưa vào file chung và tăng `?v=`).
- [ ] **Step 3:** Sửa CLAUDE.md và skill `ielts-de-moi` bước 8: thêm dòng `library_items` (program `IE`, nhóm `Đề NN`, phần `Reading · Mock` …) khi đăng ký bài IELTS mới.
- [ ] **Step 4:** eslint các file js đã đổi.
- [ ] **Step 5: Kiểm:** đăng ký một file thử từ `library.html` → có dòng `assignments` và `library_items`; xoá cả hai sau khi kiểm.
- [ ] **Step 6:** Commit, push; liệt kê file đã đổi và `?v=` đã tăng.
