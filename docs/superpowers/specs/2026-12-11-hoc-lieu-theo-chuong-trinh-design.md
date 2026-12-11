# Học liệu theo chương trình (trang riêng)

Ngày: 11/12/2026 · Trạng thái: chờ Bảo duyệt

## Vì sao

Hiện Học liệu nằm trong `index.html#lib` và xếp theo tuần (`week_materials.week_start`, `assignments.week_start`). Tuần nào Bảo cũng phải cập nhật học liệu. Mục tiêu: gom sẵn toàn bộ bài của từng chương trình vào một kho; đến tuần thì chỉ chọn trong kho và giao cho lớp.

## Mục tiêu

- Trang Học liệu riêng, kho xếp 3 tầng: **Chương trình → Nhóm (Unit / Đề / Chủ đề) → Bài**.
- Giao bài từ kho: chọn một nhóm là các bài trong nhóm được tick sẵn, bỏ tick phần chưa muốn mở, chọn lớp và tuần hoặc ngày học, rồi giao.
- Bài mới từ giờ đi theo luồng này.

## Không làm (lúc này)

- Không chuyển bài cũ vào kho. Bài cũ vẫn xem theo tuần, sau này Bảo quyết.
- Không dời file bài. File vẫn nằm ở `<lớp>/w<số>/`, kho chỉ ghi bài nào thuộc chỗ nào.
- Không đổi trang học viên, khoá Practice, chấm điểm, key, Mock tracking, In-class room.

## Điều không được để xảy ra

- Bài có thật mà không hiện trong kho, hoặc kho hiện bài đã tắt.
- Học viên đọc được bảng kho (bảng mới phải có RLS: chỉ giáo viên).
- Giao bài sai lớp hoặc sai ngày làm Practice mở sai giờ.

## Cấu trúc kho theo chương trình

| Chương trình | Nhóm | Phần (bài) trong nhóm |
|---|---|---|
| GS8–GS11 | Unit | Từ vựng (Lý thuyết, Bài tập), Ngữ pháp (Lý thuyết, Bài tập), Nghe, Nói, Đọc, Viết, Bài tập tăng cường |
| AC12 · GS12 | Unit | như GS (dùng chung kho GS12 nếu nội dung giống) |
| AC12 · TN THPT | Đề | Mock, Practice, In-class |
| AC12 · ĐGNL V-ACT | Đề | Mock, Practice, In-class |
| IELTS | Bộ đề | Reading, Listening, Writing; mỗi kỹ năng Mock, Practice, In-class |
| TOEIC | Bộ đề | Mock, Practice, In-class |
| Giao tiếp | Chủ đề | (Bảo bổ sung sau) |

## Các cách đã cân nhắc

1. Thêm cột `program`, `unit`, `part` vào `assignments`: ít thay đổi nhất, nhưng trộn kho với bài.
2. **Bảng mới `library_items` trỏ tới `assignments` (Bảo chọn).** Kho tách bạch, dễ mở rộng. Rủi ro: kho và bài thật lệch nhau ở khâu đăng ký và xoá.
3. Suy từ tên file, không đổi schema: dễ sai, không đổi được thứ tự và tên hiển thị.

## Thiết kế

### Dữ liệu (đổi schema, cần Bảo duyệt)

Bảng `library_items`:
- `id`
- `program`: `GS8`…`GS11`, `GS12`, `TN`, `DGNL`, `IE`, `TO`, `GT`
- `group_label`: ví dụ `Unit 03`, `Đề 09`, `Chủ đề: Travel`
- `group_order`: số, để sắp nhóm
- `part`: ví dụ `Từ vựng · Lý thuyết`, `Reading · Mock`
- `part_order`: số
- `assignment_id`: trỏ tới `assignments.id` (xoá bài thì xoá theo)
- `created_at`

RLS: chỉ giáo viên (`is_teacher()`) được đọc và ghi.

Giao bài không đổi: vẫn ghi vào `assignment_classes` (lớp, `week_start`, `due_at`, `session_dates`).

### Trang

- Trang mới `library.html`, dùng chung `lms.js`, `lms.css`, `nav.js`. Code của trang tách thành file js riêng.
- Mục "Học liệu" trong `nav.js` trỏ sang `library.html`. Tăng `nav.js?v=` ở mọi trang.
- Bỏ màn `#lib` khỏi `index.html`. Ô "Học liệu tuần này" và nút sửa ở Tổng quan trỏ sang trang mới.
- Bố cục: chọn chương trình (tab hoặc cột trái) → danh sách nhóm → mở nhóm ra thấy các bài, có ô tick, nút **Giao** mở hộp chọn lớp, tuần và ngày học (dùng lại logic `saveClassDates`).
- Bài cũ chưa có trong kho: một mục "Theo tuần (cũ)" giữ cách xem hiện nay.

### Đăng ký bài

- Đăng ký bài (`index-lib.js`, chuyển sang trang mới) cho chọn thêm chương trình, nhóm, phần. Bước này tạo dòng `assignments` và dòng `library_items` cùng lúc.
- Cập nhật bước 8 skill `ielts-de-moi` và mục "Tự đăng ký bài" trong CLAUDE.md: thêm dòng `library_items`.
- Kho chỉ hiện bài có `assignments.is_active = true`.

## Để người làm tự quyết

- Bố cục chi tiết, màu, icon (theo giao diện LMS hiện tại, thang cỡ chữ trong CLAUDE.md, chụp kiểm ở 1440px).
- Cách chia file js của trang mới.
- Gợi ý sẵn nhóm và phần từ tên file khi đăng ký (chỉ là gợi ý, Bảo sửa được).

## Còn mở

- `week_materials` (link không chấm điểm): có đưa vào kho không, hay chỉ kho cho `assignments`. Đề xuất của Claude: chỉ `assignments`, link ngoài thì đăng ký thành bài loại `lesson`.
- Danh sách phần của Giao tiếp.
