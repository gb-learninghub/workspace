# gblearning LMS

Hệ thống quản lý lớp học của Bảo (giáo viên tiếng Anh, Việt Nam). Web tĩnh trên GitHub Pages (gb-learninghub.com), dữ liệu ở Supabase (project_id `bumaiagvgpewhvczgwio`). Không có bước build.

Giao tiếp bằng tiếng Việt tự nhiên, ngắn gọn. Bảo không biết code: khi hướng dẫn kỹ thuật, giải thích từng bước. Không tự đổi cấu trúc, giao diện, tính năng đã thống nhất. Đề xuất mới thì nói rõ là đề xuất, chưa làm khi chưa được đồng ý.

## Tìm quy tắc theo vùng

Trước khi sửa vùng nào phải đọc hết file của vùng đó; đụng giao diện thì đọc thêm Giao diện chung. Không cần đọc các vùng khác. Mục nhắc "xem mục ..." mà không thấy trong file thì tìm bằng `grep -rn "tên mục" docs/quy-tac CLAUDE.md`.

| Vùng | File | Gồm |
|---|---|---|
| Giao diện chung | [docs/quy-tac/giao-dien-chung.md](docs/quy-tac/giao-dien-chung.md) | màu, khung đen, bốn số, nút, pill, icon, cửa sổ, menu, điện thoại, số tiền, ngày tháng |
| Tổng quan, Lịch tuần | [docs/quy-tac/tong-quan-lich-tuan.md](docs/quy-tac/tong-quan-lich-tuan.md) | `index.html`, `index.js` |
| Tài chính | [docs/quy-tac/tai-chinh.md](docs/quy-tac/tai-chinh.md) | `tuition.html`, `money-due.js`: học phí, thu chi, thẻ, vay, lãi |
| Lớp học, Học viên, Phụ huynh (danh sách) | [docs/quy-tac/lop-hoc-vien.md](docs/quy-tac/lop-hoc-vien.md) | `classes.html`, `class.html`, `student-list.html`, `parent-list.html`: trang lớp, tiến độ, quỹ, điểm game, số buổi và nợ |
| Giáo viên, Việc hôm nay | [docs/quy-tac/giao-vien.md](docs/quy-tac/giao-vien.md) | `teacher.html`, `teacher.js`, `lms-ic.js`, `lms-todo.js`, `lms-hw.js`: Lịch dạy, chọn bài cho buổi, Bài nộp, Từ điển |
| Trang học viên | [docs/quy-tac/trang-hoc-vien.md](docs/quy-tac/trang-hoc-vien.md) | `student.html`, `student.js`, `student-flat.css`, `vocab-*.js` |
| Trang phụ huynh | [docs/quy-tac/trang-phu-huynh.md](docs/quy-tac/trang-phu-huynh.md) | `parent.html` |
| Học liệu, giao bài | [docs/quy-tac/hoc-lieu.md](docs/quy-tac/hoc-lieu.md) | `library.html`, `library.js`: kho, cửa sổ Giao, tên bài, tên phần |
| Soạn tài liệu | [docs/quy-tac/soan-tai-lieu.md](docs/quy-tac/soan-tai-lieu.md) | `exam-*.js`, `soan/`: màn hình soạn, đăng, lý thuyết, đọc file |
| Bài làm Mock, Practice | [docs/quy-tac/bai-lam.md](docs/quy-tac/bai-lam.md) | file `-mock`, `-practice`, cách giao, đăng ký Supabase |
| In-class | [docs/quy-tac/in-class.md](docs/quy-tac/in-class.md) | file `-inclass`, `inclass.html`, remote, Room, highlight |

## Cách ghi quy tắc (Bảo yêu cầu 01/01/2027)

- Có quy tắc mới thì sửa thẳng vào mục cũ hoặc thay mục cũ, đúng file của vùng đó. Không ghi thêm mục mới kiểu "thay chỗ nào ghi khác" rồi để bản cũ nằm lại.
- Trước khi ghi, `grep` tên tính năng trong `docs/quy-tac/` và file này; chỗ nào trái với quy tắc mới thì sửa hoặc xóa luôn trong lần đó.
- (02/01/2027) Đổi quy tắc hay cách chạy thì sửa luôn bài kiểm còn theo bản cũ trong cùng lần đó: `grep` tên nút, tên tính năng trong `tools/check-*.mjs`, `tools/*.test.mjs`, `.claude/skills`. Lý do: Submit đổi ngày 02/01 mà bài kiểm màn hình soạn còn theo 01/01 nên báo hỏng nhầm.
- (Bảo chốt 02/01/2027) Hai đoạn quy tắc trái nhau thì tra code: giữ đoạn khớp bản đang chạy trên web, xóa đoạn kia.
- Mỗi quy tắc nằm đúng một chỗ. File này chỉ giữ quy tắc dùng cho mọi vùng.

## Cấu trúc

- Trang quản lý: `index.html` (tổng quan), `library.html` (Học liệu: kho theo chương trình, `library.js`), `classes.html`, `class.html`, `student-list.html`, `parent-list.html`, `tuition.html`, `teacher.html`, `inclass.html` (In-class theo lớp).
- Trang học viên: `student.html`, `parent.html`. Link ngắn `/hs/`, `/ph/`: `404.html`.
- Đề soạn trong Học liệu: màn hình soạn là `exam-*.js`; trang học sinh và In-class là `soan/` (`run.js`, mở theo `?d=<số đề>`), nội dung nằm ở bảng `exam_docs`, không có file riêng trong repo.
- In-class dùng chung: `inclass-room.js`, `inclass-remote.js`, `inclass-here.js`, `inclass-focus.js`, `class-hl.js`. Trang bài dùng chung: `gb-code.js`, `save-submit.js`.
- Dùng chung: `lms.js`, `lms.css`, `lms-polish.css`, `lms-mode.js`, `lms-dlg.js`, `lms-tiles.js`, `lms-att.js`, `overview-redesign.css`, `tailwind.css`.
- Giao diện học viên và giáo viên: `shell.css` (khung chung), `student.css`, `student-flat.css` (chỉ trang học viên), `teacher.css` (chỉ trang giáo viên), `student.js`, `teacher.js`. Từ vựng: `vocab-*.js`.
- Bài cũ (trước 12/2026) theo lớp và tuần: `<lớp>/w<số>/` với lớp là `ac08` đến `ac12`, `ielts`, `toeic`, `gt`. Ví dụ `ac12/w11/ac12-tncu-11.html`.
- Từ 12/2026 file mới xếp theo bộ đề, không theo tuần: `ielts/deNN/`, `toeic/deNN/`, `ac12/tnNN/`, `ac12/dgnlNN/`, `gsNN/uNN/`, `gt/topicNN/` (Giao tiếp theo chủ đề). File cũ giữ nguyên chỗ, không dời (đường dẫn nằm trong Supabase và `FILEKEY` của ghi chú). Đăng ký bài ở `index-lib.js` tự gợi ý thư mục bằng `setDir(tên file)`. Số trong tên file có thể khác số đề trên web (`ielts13` là Đề 10, `ac12-tn-15` là Đề 10): xem mục Số đề trong `hoc-lieu.md`.

## Quy tắc canh chỉnh (Bảo chốt 28/12/2026, mọi trang, mọi khổ máy)

- Mọi thứ thẳng hàng cả ngang lẫn dọc: chữ, số, nút cùng loại nằm chung một mép từ trên xuống, cùng hàng thì ngang nhau.
- Hàng và cột đều nhau: cùng chiều cao, cùng khoảng cách, cột cố định, không co giãn theo nội dung từng hàng.
- Dữ liệu ưu tiên nằm đúng một hàng, không để tự nhảy xuống hàng. Chật thì rút chữ, sắp lại chỗ, hoặc chia sẵn thành các hàng cố định. Không trông vào `flex-wrap` để tự xuống hàng.
- Chỗ nào buộc phải xuống hàng (kể cả chia sẵn thành nhiều hàng) thì hỏi Bảo duyệt trước rồi mới đưa lên web. Đoạn văn, đề bài, lời giải là chữ chảy tự nhiên, không tính.
- Trước khi đẩy phải thử ở 430px và 1440px với tên dài nhất, số lớn nhất.

## Quy tắc báo quyết định thẩm mỹ (Bảo chốt 28/12/2026, mọi việc có đụng giao diện)

- Trong lúc làm, ghi lại liên tục mọi quyết định thẩm mỹ, thiết kế tự đưa ra mà Bảo chưa dặn, chưa duyệt trong mẫu (màu, cỡ, vị trí, kiểu nút, cách ẩn hiện, trạng thái mặc định).
- Làm xong thì liệt kê hết: đang dùng cách nào, các lựa chọn khác đã cân nhắc, kèm hình minh họa để Bảo chọn. Không có quyết định nào thì khỏi ghi.
- (Bảo yêu cầu 28/12/2026) Đưa theo **bộ giao diện**, không hỏi lẻ từng chỗ: gom các quyết định mới thành hai, ba bộ hoàn chỉnh, mỗi bộ có tên, một tinh thần chung và hình cả màn hình; bộ đang dùng đứng đầu, nói rõ nghiêng về bộ nào. Bảo chọn nguyên bộ, muốn trộn thì nói thêm.

## Quy tắc không được phá

- Mỗi bài chỉ có **một bản** trong repo. Trước khi sửa file bài, tra đường dẫn đang dùng trong Supabase (`assignments.page_path`, `week_materials.url`, `library_items.url`) và chỉ sửa đúng file đó. Bài đã dời sang thư mục bộ đề (ví dụ IELTS 09: `ielts/de09/`, không còn ở `ielts/w14/`) thì dời bằng `git mv`, không để lại bản sao ở thư mục tuần; dựng lại bằng script (`build_ielts.py`, `build_reading.py`, nằm trong các skill IELTS, không có trong repo) thì `--folder` là thư mục bộ đề. Sau khi dời hoặc dựng, kiểm không có tên file trùng: `git ls-files '*.html' | awk -F/ '{print $NF}' | sort | uniq -d` phải rỗng.
- Đường dẫn bài học `<lớp>/w<số>/<file>` được lưu trong Supabase (`assignments.page_path`, `week_materials.url`) và `index.html` tự suy thư mục từ mã bài. Đổi tên hoặc dời thư mục tuần là phải sửa cả hai chỗ này.
- Cache bust thủ công: mọi `<script>` và `<link>` dùng `?v=N`. Sửa file nào thì tăng `v` của file đó ở mọi trang gọi nó.
- Mobile (<=640px) nav là thanh tab trắng trên cùng, có scroll ngang (trang học viên cũng vậy). Tablet (641-1023px) nav ở dưới. Selector mobile phải là `body>#lms-nav` vì có rule `!important`.
- (26/12/2026) **Mã học viên trong link** (`gb-code.js`, `GBCode.clean`): nạp trước mọi script khác ở `student.html`, `parent.html`, các trang `soan/` của học sinh và mọi trang bài có hỏi mã (không nạp ở In-class). File này lấy đúng 8 số khi link dính ký tự thừa, và giữ `?s=mã` trên địa chỉ khi trang bài xóa đi, để tải lại trang không rơi về mã của người dùng máy trước (`localStorage.sc`). Mã `0000` không giữ. Ô nhập mã phải có nhãn hoặc placeholder là Mã học viên hay Student code. `.githooks/pre-push` chặn trang thiếu file này. Thử: `node --test tools/gb-code.test.mjs`; sửa thì tăng `?v=` ở mọi trang gọi nó.
- (26/12/2026, đang thử) **Link `/hs/<mã>`, `/ph/<mã>`** (`404.html`): GitHub Pages mở `404.html` cho đường dẫn không có thật, file này chuyển sang `student.html?s=`, `parent.html?s=`. Lý do: máy một em mở link `?s=` trong Zalo ra trang bạn cùng lớp dù trong chat chỉ có link của em. Nút chép link học viên (trang Học viên, trang lớp) ra dạng `/hs/`, link phụ huynh (trang Phụ huynh, trang Học viên) ra dạng `/ph/`; link cũ `?s=`, `#` vẫn phải chạy, Bảo chỉ gửi link mới cho em nào bị nhầm. Tin chép sẵn ở khung Lâu chưa vào cũng dùng `/hs/`.
- Safari không có speculation rules; warm-up trang kế dùng fetch ở pointerdown (trong `lms.js`, `initSidebar`).
- `sessionStorage.lms_teacher_ok` cache kết quả kiểm giáo viên 30 phút; `signOut` xoá nó.
- Điểm Reading cộng cả 3 part (`sumFirst`), không lấy một part.

## Thang cỡ chữ

- (Bảo chốt 26/12/2026) **Một font cho toàn bộ web: Be Vietnam Pro**, kể cả trang học viên, phụ huynh, trang bài học, Mock, Practice, In-class. Trang mới phải có thẻ `<link>` Google Fonts của font này trong `<head>` và khai báo `font-family` có Be Vietnam Pro đứng đầu, ô nhập và nút dùng `inherit`. Ngoại lệ: chữ đều nét (mã), hai chỗ phiên âm, file Word tải về (Aptos).

- Giao diện LMS (CSS, JS, HTML gốc): chỉ dùng 12, 13, 14, 15, 16, 18, 20px. Trang bài học `<lớp>/w<số>/` thêm 22px.
- Sàn 12px cho mọi chữ đọc, kể cả nhãn, huy hiệu, chữ phụ. Không dùng cỡ lẻ (12.8, 14.5, 19.2...) và không dùng 17px.
- Từ 24px trở lên là chữ trang trí (tiêu đề, số lớn), tự do. Cỡ theo `em` hoặc `%` giữ nguyên.
- Ô nhập trên iPad giữ ít nhất 16px, nếu không Safari tự phóng to trang.
- Chữ to lên có thể làm tràn khung cố định (`max-width`, `height`, `overflow:hidden`). Sau khi đổi cỡ chữ phải soát các khung này.

## Supabase

Bảng chính: `students`, `classes`, `class_settings`, `sessions`, `attendance`, `assignments`, `assignment_classes`, `assignment_excluded`, `submissions`, `writing_submissions`, `grades`, `student_targets`, `student_scores`, `library_items` (kho Học liệu), `exam_docs` (đề soạn), `week_materials`, `vocab_*`, `app_settings` (phần của buổi `ic_buoi`, kế hoạch lớp `class_plans`). RPC: `student_portal`, `parent_portal`, `student_library`, `student_exam`, `teacher_exam`, `submit_assignment`, `submit_assignment_part`, `submit_writing`, `is_teacher`. Kho file: `audio`, `vocab-audio` (công khai), `voice`, `de-word` (riêng). Đổi schema phải hỏi Bảo trước.
- (Bảo chốt 24/12/2026) Máy chấm câu điền, viết câu không kể dấu câu, khoảng trắng thừa, chữ hoa thường, nháy cong hay thẳng; thiếu dấu nháy (`its`, `it's`) và dấu trong số (`9.30`) vẫn tính. Hàm `ans_loose`, `ans_plain`, gọi trong `submit_assignment`, `submit_assignment_part`, `lesson_check`, `exam_grade`; RPC chấm mới phải gọi `ans_loose`.
- (Bảo yêu cầu 27/12/2026) Em vào lớp sau chỉ tính buổi từ ngày bắt đầu học, ở trang học viên và trang phụ huynh (`v_new` trong RPC `student_portal`, `parent_portal` gọi lại hàm này): lấy `students.start_date`, trống thì `created_at`, riêng em nhập web đợt đầu 09/11/2026 mà trống thì tính đủ buổi của lớp; buổi em có điểm danh luôn hiện. `pre_join` trả số buổi lớp đã dạy trong tháng em vào, trước ngày vào, để `student.js` trừ vào mức tháng (`monthStat`). Số ở trang lớp là của cả lớp, không đổi. SQL: `docs/superpowers/sql/2026-12-27-student-portal-start-date.sql`.
- Loại riêng từng học viên khỏi bài đã giao cho lớp (14/12/2026): bảng `assignment_excluded(assignment_id, student_id)`, hàm `asg_excluded(assignment_id, student_id)` được gọi trong các RPC phía học viên (`student_portal`, `student_assignment`, `student_library`, `get_progress`, `get_writing_progress`, `save_draft`, `submit_*`, `student_results`, `student_vocab_list`). Làm ở hộp Giao bài trong `library.js`: chọn lớp thì hiện học sinh, bấm vào tên là loại (tên gạch ngang). RPC mới đọc `assignment_classes` phải thêm điều kiện này.

## Cách làm việc

- (31/12/2026) Chạy bộ kiểm trên cloud (Linux): đặt `CHROME` tới Chromium kèm `--no-sandbox`, `LANG=C.UTF-8` (thiếu thì không mở được file tên có dấu), cài font Be Vietnam Pro. Trên Linux có bốn bài hỏng sẵn kể cả với bản đang chạy: `--scan`, `--trong` (bảng chọn trong cột trái), `SOAN_PART=reading` (ô kéo lệch 1px), `check-hw` (cắt chữ Bài tập tăng cường); `check-lop` lúc đạt lúc không. Gặp thì chạy cùng bài đó trên bản `origin/main` để so, hỏng khác đi mới là lỗi mới. Hỏng giống nhau vẫn phải so từng con số đo: 31/12/2026 bài `--nut` hỏng ở cả hai bản nên bị bỏ qua, mà bản mới có lỗi thật (tên đề đẩy thanh đầu trang xuống hàng).
- (Bảo yêu cầu 02/01/2027) **Kiểm nhẹ, không làm nặng máy Bảo** (8GB RAM): `bash tools/check-all.sh` chỉ chạy bài liên quan tới file vừa sửa so với bản trên web, từng bài một, nhường máy (`XEM=1` xem trước tên bài, `ONLY='nut|phone'` chọn bài). Không chạy đủ bộ (`DU=1`, 56 bài) khi Bảo đang dùng máy; cần thì hỏi Bảo trước hoặc chạy trên cloud (`DU=1 P=8`). Bảng file nào chạy bài nào là hàm `bai` trong file đó, thêm file mới thì thêm vào bảng. Bài kiểm nào mở Chrome ngầm cũng phải có dòng đầu `import './check-nen.cjs'` để bị ngắt thì Chrome tắt theo; script thử tạm cũng nạp file này. Xong việc mà `ps -Ao command | grep -- --headless` còn Chrome của mình thì tắt.
- Sửa nhỏ, giữ nguyên phần đang chạy tốt. Không tạo file hay bản phụ không cần.
- (Bảo yêu cầu 02/01/2027) Luôn giữ bản mới nhất: trước khi đẩy thì `git fetch` và ghép vào `origin/main` mới nhất, không ghi đè; đẩy xong thì kéo `main` ở thư mục gốc trên máy Bảo về cho khớp web (chỉ `--ff-only`, file chưa theo dõi của Bảo để nguyên). GitHub Pages cho máy giữ trang cũ tới 10 phút, Bảo nói chưa thấy bản mới thì nghĩ tới chỗ này trước.
- Sau khi sửa: chạy eslint `no-undef` cho file js đã đổi, rồi báo rõ phần nào chưa kiểm trên trình duyệt thật. Không nói đã kiểm khi chưa kiểm.
- Cuối mỗi việc, liệt kê file đã đổi và tăng `?v=` nào.
- Không bao giờ ghi khoá bí mật (service_role, token Telegram, mật khẩu, khoá API riêng) vào bất kỳ file nào trong repo. Repo này công khai. Chỉ khoá công khai (anon/publishable) của Supabase được nằm trong code. Nếu cần khoá bí mật, hỏi Bảo cách lưu ở phía Supabase, không dán vào file.
- Thư mục `0. My Tutor` bên ngoài (PDF, mp3, tài liệu) không thuộc repo. Không thêm vào git.
