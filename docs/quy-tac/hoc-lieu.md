# Học liệu, giao bài

Áp dụng cho: `library.html`, `library.js`: kho, cửa sổ Giao, tên bài, tên phần. Quy tắc chung nằm ở `CLAUDE.md`.

- `library.html` + `library.js`. Danh sách chương trình (mã, tên, chia theo Unit/Đề/Chủ đề, số nhóm dựng sẵn, các phần, có Review hay không) lưu ở `app_settings` khoá `library_programs`, sửa được trên trang (nút Thêm chương trình, nút bánh răng); chưa lưu thì dùng mặc định trong `library-programs.js` (file chung, `library.html` và `student.html` cùng nạp; sửa thì tăng `?v=` ở cả hai trang). Bảng `library_items` (chỉ giáo viên): `program` (mã chương trình, chữ hoa và số), `group_label` (Unit NN, Đề NN, chủ đề), `group_order`, `part`, `part_order`, và hoặc `assignment_id` hoặc `url` + `title` (In-class nằm ở `week_materials`, không có dòng `assignments`).
- Giao từ kho: bài có `assignment_id` gọi `assign_assignment_bulk` rồi `saveClassDates`. Kho chỉ chứa Mock và Practice để giao.
- In-class (Bảo chốt 26/12/2026) nằm ở đúng hàng của bài trong Học liệu: nút In-class cạnh Mock, Practice (`icOf`, `icRows`, `icRest` trong `library.js`). Đề soạn khớp theo mã nháp, file riêng khớp theo tên file, trang gộp cả đề thì mở thẳng tab của kỹ năng (`#reading`, `#tn`...), không khớp bài nào thì thành hàng riêng. In-class không tính vào số bài trong kho, không có nút Giao. Làm In-class mới vẫn thêm một dòng `library_items` có `url`. In-class cũ ngoài kho (chỉ có ở `week_materials`) thì mở ở Lịch dạy. AC12 chia hai thẻ Global Success và V-ACT & TN THPT ở Học liệu, trang học viên và trang giáo viên (`icPlace`), dữ liệu vẫn giữ mã `TN`, `DGNL`, `GS12`.
- (25/12/2026) Trang Học liệu hiện ngay kho của lần mở trước từ `localStorage.gb_kho` (`paintOld` trong `library.js`), dữ liệu mới về thì vẽ lại nếu khác, lúc chờ thì khung chưa bấm được; đăng xuất là xoá.
- (26/12/2026) Học liệu ghi tên Unit cạnh số (Unit 03: Music) ở đầu nhóm, cửa sổ Giao, Đã giao và ô Thuộc lúc soạn (`titled`, `loadNames` trong `library.js`), lấy từ khung `gs_frame_<mã>`; chưa có khung (lớp 6) thì chỉ ghi Unit. Cửa sổ Thêm, Sửa chương trình có nút **Tải tài liệu** (PDF, Word; `readProg`, `saveUnits`, `outline` trong `exam-frame.js`): đọc ra số Unit hay Đề, tên từng Unit, các phần, từ vựng rồi điền sẵn, Bảo sửa rồi Lưu; chỉ lưu khung, không lưu file.
- (Bảo yêu cầu 28/12/2026) Học liệu ghi Global Success kèm số lớp (Global Success 08, `tabOf`), không ghi số lượng bài cạnh tên chương trình (tổng đã có ở hàng bốn số).
- (Bảo yêu cầu 28/12/2026) Danh sách Unit ở mọi ô chọn (Thuộc, Giao...) có Giữa kì, Cuối kì nằm xen giữa các Unit theo thứ tự học (`defGroups` trong `library-programs.js`), không dồn vào cuối.
- (Bảo yêu cầu 28/12/2026) Học liệu, bấm một trong bốn ô số (Bài trong kho, Test, In-class, Nháp): hiện mọi file loại đó của mọi chương trình, không phải chọn chương trình (`flat` trong `library.js`, `#kho.is-flat`): một danh sách liền không có tiêu đề nhóm (Bảo chọn Bộ 2, 28/12/2026), mỗi file một hàng 44px ghi đủ IELTS · Đề 09 · Reading 09, cuối hàng là Mở hoặc Soạn tiếp, Xóa nháp; bấm lại ô hoặc Xem theo chương trình thì về như cũ.
- (Bảo yêu cầu 28/12/2026) Học liệu ghi ngày giao và hạn làm ở hàng Unit, Đề và hàng từng bài (`whenOf`); nháp có nút Xóa nháp cạnh Soạn tiếp, có hỏi trước. Cửa sổ Giao (Bảo yêu cầu 28/12/2026, thay kiểu bảng có ô tick): cửa sổ dọc rộng 420px, cao cố định, làm lần lượt năm phần Bài, Lớp, Học sinh, Hạn làm, Giờ mở (`STEPS`, `sums`, `drawSteps`, `goStep`); mỗi lần mở một phần, phần còn lại thu một hàng ghi tóm tắt (8/10 em, bỏ ...), bấm hàng nào mở phần đó, nút Tiếp qua phần sau. Chọn bằng chữ (`pickT`, `.as-t`): đang chọn thì đậm gạch vàng, tên học sinh xếp một cột, bấm để loại thì gạch ngang; không dùng ô tick. Lớp đang giao chọn sẵn, mở ra là các hàng tóm tắt, lưu lại không cần chọn lại, chỉ ghi chỗ có đổi. Bảng `assignment_classes` không có cột `id`.
- (Bảo yêu cầu 01/01/2027) **Giao bài không gắn buổi.** Buổi nào học phần nào chọn ở Lịch dạy (Ngẫu nhiên, Chọn phần), cửa sổ Giao, Đăng, Đăng nhiều nháp không còn chọn buổi. Bài mới giao để trống `session_dates`, `week_start` là thứ Hai tuần này, hẹn giờ mở thì là tuần mở (`weekOf` trong `library.js`), nhờ đó trang học viên, phụ huynh vẫn ghi là bài giao trong tuần. Bài đã gắn buổi từ trước giữ nguyên dữ liệu.
- (Bảo yêu cầu 28/12/2026) Học liệu trên máy tính: số phần (0/7 phần) đứng cạnh nút Đã giao, thẳng một cột; nhãn Nháp, Đã gỡ sát tên Unit, Đề; điện thoại số phần nằm dưới tên.
- (28/12/2026) Danh sách trong Học liệu: các phần xếp theo số (Từ vựng, Từ vựng 02; `ixn`), tên bài không lặp lại chữ Unit hay tên phần đã ghi ở cột trái (`own`, `no-nm`); cột chương trình và tên bài thẳng mép khung đen, tên Đề (khối `<style>` cuối `<head>` của `library.html`).
- Đăng ký file mới vẫn ở Học liệu theo tuần (cũ) `index.html#lib`, rồi thêm vào kho ở `library.html`. Đề cũ của TN THPT, V-ACT đã vào kho (mục Số đề); bài cũ của chương trình khác chưa vào, Bảo quyết sau.

## Số đề TN THPT, V-ACT và IELTS (Bảo chốt 01/01/2027)

- Đếm từ 01 theo thời gian. Chỉ số hiện ra là đổi; mã bài, đường dẫn, tên file giữ số cũ, không được đổi theo:
  - Đề 01 đến 04: file tuần `ac12/w11` đến `w14` (`tncu`, `dgnlcu`, trước ghi 11 đến 14 (cũ)). Trong kho để `auto_assign` là false, không tự giao thêm.
  - Đề 05 đến 10: thư mục `tn10` đến `tn15`, `dgnl10` đến `dgnl15`, mã `2627-10` đến `2627-15`.
  - V-ACT Đề 11: đề soạn `d=141`, mã `dgnl2627-01`.
- Chỗ nào đọc số từ tên file thì trừ 5 cho số 10 đến 15 (`guess` trong `student.js`, `suggestFor` trong `library.js`, `icPlaceRaw` trong `lms-ic.js`, `deNo` trong `index-lib.js`). Đề soạn mới mang số 10 đến 15 của năm học 2627 có mã thêm chữ b (`ma` trong `exam-publish.js`) để không trùng mã cũ. Đề mới nên soạn trong Học liệu; file HTML mới không đặt tên `ac12-tn-11` đến `15`, `ac12-dgnl-11` đến `15` vì đã có file.
- IELTS cũng đếm từ 01 theo thời gian, cùng nguyên tắc trên:
  - Đề 01 đến 10: file `ielts04` đến `ielts13`, mã `IELTS04` đến `IELTS13` (trừ 3). Đề 01 đến 05 trong kho để `auto_assign` là false.
  - Đề 11: nháp Reading `d=139`. Đề 12: Speaking `d=126` (mã `IELTS01`), Reading `d=140` (mã `IELTS15`).
  - Chỗ đọc số từ tên file trừ 3 cho số 04 đến 13: `guess`, `suggestFor`, `icPlaceRaw`, `deIe` (`index-lib.js`), `same` (`gb-code.js`). Đề soạn mới số 01 đến 15 có mã thêm chữ b (`maIe` trong `exam-publish.js`).
- (Bảo yêu cầu 01/01/2027) Tải file lên soạn thì trang tự đánh số kế tiếp, tính cả kho và nháp, bỏ số ghi trong tên file (`seek` trong `exam-editor.js`, `nextNo` trong `library.js`). IELTS đếm riêng từng kỹ năng; Global Success đếm trong từng Unit, từng loại. Sửa tay ô Số vẫn được; bản đã lưu (.json) và ô Chưa có bài giữ số của nó.
- SQL: `docs/superpowers/sql/2027-01-01-doi-so-de-ac12.sql`, `2027-01-01-doi-so-de-ielts.sql`.

## Khuôn tên bài (chốt 12/2026)

- `assignment_name` theo dạng `Chương trình · Nội dung · Loại`, ví dụ `IE · Reading 09 · Mock test`, `TO · Ôn tập HK1 Đề 02 · Practice test`, `AC12 · TN THPT 14 · Mock test`, `GS8 · Đề cương HK1 01 · Practice test`. Mã chương trình: IE, TO, AC12, GS8–GS11, GT. Không ghi tuần, năm. Số đề 2 chữ số, bài ôn thi học kì luôn có `Đề NN`, đề cương chỉ ghi số (`Đề cương HK1 01`). Loại: `Mock test`, `Practice test` (bài cũ không chia thì bỏ trống hoặc `Lesson`).
- Đăng ký bài ở `index-lib.js` tự tạo tên từ đường dẫn file (`stdName`); file chưa có mẫu thì giữ tên cũ. Bảng Học liệu bỏ phần loại và tiền tố khi hiện tên (cả GS); khối GS hiện ở cột Chương trình (GS08, GS09...).

## Tên phần đề TN THPT và V-ACT (chốt 22/12/2026)

- Tab ghi tên phần, không ghi khoảng câu: Điền từ 1, Điền từ 2, Sắp xếp, Điền câu, Đọc hiểu 1, Đọc hiểu 2 (`label`). V-ACT: Trắc nghiệm, Tìm lỗi sai, Câu đồng nghĩa, Đọc hiểu 1, Đọc hiểu 2. Điện thoại ghi P1 đến P6 (V-ACT đến P5) (`short`, dài hơn thì thanh trên bị thêm một hàng). Áp dụng cho Mock, Practice, In-class, Lesson. Chữ "Questions 1–6" trong khung câu hỏi chỉ ẩn bằng `.rng`, không xoá khỏi trang, vì highlight đã lưu tính theo vị trí ký tự của `#qs`.
