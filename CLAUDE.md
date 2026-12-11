# gblearning LMS

Hệ thống quản lý lớp học của Bảo (giáo viên tiếng Anh, Việt Nam). Web tĩnh trên GitHub Pages (gb-learninghub.com), dữ liệu ở Supabase (project_id `bumaiagvgpewhvczgwio`). Không có bước build.

Giao tiếp bằng tiếng Việt tự nhiên, ngắn gọn. Bảo không biết code: khi hướng dẫn kỹ thuật, giải thích từng bước. Không tự đổi cấu trúc, giao diện, tính năng đã thống nhất. Đề xuất mới thì nói rõ là đề xuất, chưa làm khi chưa được đồng ý.

## Cấu trúc

- Trang quản lý: `index.html` (tổng quan), `library.html` (Học liệu: kho theo chương trình, `library.js`), `classes.html`, `class.html`, `student-list.html`, `parent-list.html`, `tuition.html`, `teacher.html`.
- Trang học viên: `student.html`, `parent.html`.
- Dùng chung: `lms.js`, `lms.css`, `lms-polish.css`, `lms-mode.js`, `lms-tiles.js`, `lms-att.js`, `overview-redesign.css`, `tailwind.css`.
- Giao diện học viên và giáo viên: `shell.css`, `student.css`, `teacher.css`, `student.js`, `teacher.js`. Từ vựng: `vocab-*.js`.
- Bài học theo lớp và tuần: `<lớp>/w<số>/` với lớp là `ac08`, `ac12`, `ielts`, `toeic`, `gt`. Ví dụ `ac12/w11/ac12-tn-11.html`.
- Menu là `<nav id="lms-nav">`, có ở mọi trang quản lý. Thêm hoặc đổi mục menu phải sửa ở tất cả các trang.

## Quy tắc không được phá

- Đường dẫn bài học `<lớp>/w<số>/<file>` được lưu trong Supabase (`assignments.page_path`, `week_materials.url`) và `index.html` tự suy thư mục từ mã bài. Đổi tên hoặc dời thư mục tuần là phải sửa cả hai chỗ này.
- Cache bust thủ công: mọi `<script>` và `<link>` dùng `?v=N`. Sửa file nào thì tăng `v` của file đó ở mọi trang gọi nó.
- Mobile (<=640px) nav là thanh đen trên cùng, có scroll ngang. Tablet (641-1023px) nav ở dưới. Selector mobile phải là `body>#lms-nav` vì có rule `!important`.
- Safari không có speculation rules; warm-up trang kế dùng fetch ở pointerdown (trong `lms.js`, `initSidebar`).
- `sessionStorage.lms_teacher_ok` cache kết quả kiểm giáo viên 30 phút; `signOut` xoá nó.
- Điểm Reading cộng cả 3 part (`sumFirst`), không lấy một part.

## Thang cỡ chữ

- Giao diện LMS (CSS, JS, HTML gốc): chỉ dùng 12, 13, 14, 15, 16, 18, 20px. Trang bài học `<lớp>/w<số>/` thêm 22px.
- Sàn 12px cho mọi chữ đọc, kể cả nhãn, huy hiệu, chữ phụ. Không dùng cỡ lẻ (12.8, 14.5, 19.2...) và không dùng 17px.
- Từ 24px trở lên là chữ trang trí (tiêu đề, số lớn), tự do. Cỡ theo `em` hoặc `%` giữ nguyên.
- Ô nhập trên iPad giữ ít nhất 16px, nếu không Safari tự phóng to trang.
- Chữ to lên có thể làm tràn khung cố định (`max-width`, `height`, `overflow:hidden`). Sau khi đổi cỡ chữ phải soát các khung này.

## Quy chế giao bài IELTS, TOEIC, AC12 (Mock, Practice, In-class)

- Mỗi bài có 3 file cùng tên gốc: `...-mock` (homework, mã `...-Mock`, có chấm điểm), `...-practice` (lesson, mã `...-Practice`, không tính điểm, cho làm lại), `...-inclass` (slide, chỉ giáo viên, chạy bằng mã `0000`, dùng chung mã với Practice để đọc kết quả Practice). Đặt đúng đuôi, nếu sai thì bảng Học liệu không gom thành một hàng và khóa không chạy.
- Học viên chỉ mở được Practice khi đã nộp đủ các part Mock, hoặc đang trong buổi học của lớp: từ 10 phút trước `start_time` đến 5 phút sau `end_time` (giờ Việt Nam), bỏ buổi `cancel` và `cancel_free`. Mã `0000` luôn mở. Hàm `practice_open` ở Supabase kiểm tra, được gọi từ `student_assignment` và `get_progress`; `student_portal` trả thêm `is_open` cho từng bài.
- Ngày buổi học lấy từ `assignment_classes.session_dates`. Giao hàng loạt thì mỗi lớp chỉ lưu ngày trùng buổi học thật của lớp (`saveClassDates` trong `index-lib.js`). Không chọn ngày thì tính mọi buổi học của lớp trong tuần giao. Lớp không có buổi nào trong tuần chỉ mở Practice sau khi nộp Mock.
- Trang học viên (`student.js`): khung "Bài học tuần này" và "Bài tập tuần này" có dòng ghi chú cố định và các hàng cố định: IELTS gồm Reading, Listening, Writing; TOEIC gồm Listening, Reading; AC12 gồm TN THPT, ĐGNL V-ACT. Bài nhận hàng theo tên hoặc đường dẫn file. Bài Practice chưa mở hiện ổ khóa và chữ "Chưa mở", không hiện nhãn ngày học.
- Trang Practice chưa mở thì tự kiểm tra lại mỗi 60 giây và tự vào bài đúng giờ.
- Mock (IELTS Listening, Reading, Writing) có khung Student's notes nhưng không cho tra từ: không Look up, không My words, không Notebook, bôi đen hoặc chạm đúp vào chữ không hiện thẻ nghĩa (Reading vẫn giữ Highlight). Listening và Reading ghi chú theo từng câu của part đang làm, mỗi câu một ô, khóa `q<số câu>`. Writing một ô lớn cho Task, khóa theo id task, dùng để lập dàn ý. Ghi chú lưu trong bản nháp `save_draft` (khóa `notes`), không chấm điểm. Cách bật: truyền `qnotes` khi gọi `GBNotes.mount` (`student-notes.js`); không có `qnotes` thì là khung đầy đủ của Practice. Mock mới phải nạp `student-notes.js`, đặt `FILEKEY` đúng đường dẫn file Mock, và thêm một dòng về Student's notes vào hộp hướng dẫn.
- Giao diện Listening Mock (mẫu `ielts/w13/ielts08-listening-mock.html`): khung Student's notes cố định bên phải 360px, footer một hàng (Part, ô số tròn, nút câu trước/sau), số câu là ô tròn xám nhạt, chữ đề 16px mọi part và không thu nhỏ chữ (part dài thì cuộn). Trắc nghiệm 3 đáp án xếp dọc (Part 4 chia 3 cột), 4 đáp án chia 2 cột ở Part 2 và 3. Bảng bo góc 12px, ô trống phải vẫn hiện (không ẩn `td:empty`). Ví dụ mẫu Part 1 trong khung riêng có đáp án và giải thích. Kiểm giao diện bằng cách dựng HTML+CSS của file vào trang tạm rồi chụp Chrome ngầm.
- Mã `0000` ở trang Mock (Listening, Reading, Writing) không hỏi server bài đã giao cho lớp chưa: trang chạy cục bộ (`student_assignment`, `get_progress`, `save_draft`, `get_writing_progress` trả giả, bản nháp lưu tạm). Có khối `gb-key` trong file thì Listening, Reading tự chấm khi nộp; bản sạch không có key thì báo "chỉ xem thử, không chấm được" (`preview_no_key`); Writing không nộp thật (`preview_only`). Học viên thật vẫn gọi server và bị kiểm giao bài. Bản có key chỉ để ngoài repo, không bao giờ đẩy lên GitHub. Mock mới phải có đoạn xử lý `0000` này.

- Theo dõi cách làm bài Mock (`mock-track.js`, âm thầm, học viên không thấy): mọi Mock có chấm điểm (Reading, Listening, TN, ĐGNL, TOEIC, GS) nạp `mock-track.js?v=N` trước script chính, gọi `GBTrack.load(d.trk)` khi nạp bản nháp, `GBTrack.start({answers, used, notes, hl})` khi bấm Bắt đầu, nhét `trk: GBTrack.get()` vào bản nháp, và lúc nộp từng part dùng `GBTrack.pack(answers, qids)` để gửi `p.answers` (có khóa `trk`) cùng `p.seconds` vào `p_duration_seconds`. Không cần đổi schema. Giáo viên xem ở hộp chấm điểm trong `teacher.js` qua `GBTrack.review` (Bình thường / Cần xem / Nghi ngờ, chỉ là gợi ý, không trừ điểm). Writing chưa theo dõi (đã có `duration_seconds` riêng). Sửa `mock-track.js` thì tăng `?v=` ở mọi Mock và `teacher.html`.
- Làm xong bài IELTS mới (Mock, Practice của Reading, Listening, Writing) thì Claude tự đăng ký vào Supabase ngay sau khi push, không đợi Bảo nhắc: hai dòng `assignments` (Mock `homework`, Practice `lesson`), thêm `assignment_keys` cho Reading, Listening lấy từ file "(co key)" ngoài repo. Writing không có key. Chi tiết ở bước 8 của skill `ielts-de-moi`. Thêm luôn các dòng `library_items` (kho Học liệu) cho Mock, Practice và In-class. Giao cho lớp là việc của Bảo ở trang Học liệu. Hộp "Giao theo khối" báo "Chưa đăng ký" nghĩa là đã quên bước này.

## Quy chuẩn In-class (chốt 12/2026, áp dụng cho mọi file `...-inclass` có câu hỏi, tuần mới và sau này)

- Chạm đáp án là tô ngay: đúng xanh (`icr`/`ok`), sai đỏ (`icw`/`bad`), chọn lại được, không cần bấm Check. Chưa Check thì không lộ đáp án đúng khi chọn sai. Nút Check giữ nguyên cho giải thích, Evidence, kết quả cả lớp; sau Check thì đáp án đúng luôn tô xanh. Ô điền từ vẫn tô khi Enter hoặc Check. Hàm `icPaint` (biến `live = !on`) ở Reading, TOEIC, AC12; Listening sửa ở vòng `.opt,.cb` trong `icPaint`.
- Room đồng bộ nhiều thiết bị: laptop/TV, iPad, điện thoại đều mở chính file in-class (link file + `?s=0000`) và tự vào chung một room, đồng bộ hai chiều passage/part đang xem, đáp án đã chọn, câu đã Check, Evidence, hộp đáp án. Mọi file in-class có Check đều nạp `../../inclass-room.js?v=N` (trước script chính) và cuối `boot()` gọi `GBRoom.mount(D, {get, apply})` (`get` trả trạng thái dùng chung, `apply` áp lên trang). Kênh Supabase Realtime broadcast `icr-<D.code>`, không dùng bảng; trang mới vào lấy lại trạng thái từ máy đang có; không áp trạng thái khi đang gõ vào ô điền. Cuộn cũng đồng bộ: truyền `scrollers: [{el, at}]` vào `GBRoom.mount` (Reading/TN/TOEIC/ĐGNL: `#qs` neo `.qn` và `#passage` neo `.para`; Listening: `#pw` neo `.qn`, và đồng bộ `fq` bằng `goQ`), neo theo phần tử đầu tiên đang thấy nên khác cỡ màn hình vẫn tới đúng câu/đoạn. Sát đầu hoặc sát cuối khung thì gửi cờ top/bot để máy kia về đúng mép; khung đang ẩn trên điện thoại thì áp lại vị trí cuối cùng khi bấm đổi khung (Passage/Questions), và máy mới vào nhận vị trí cuộn từ máy đang có. Highlight (`state.hl`) và thẻ tra từ (`fc`) cũng đồng bộ trong `get`/`apply` của Reading, TN, TOEIC, ĐGNL: đồng bộ dữ liệu (không đồng bộ thao tác), máy nhận chỉ vẽ lại mark và thẻ, không tạo vùng chọn, không thêm sổ từ; nếu máy nhận đang bôi đen chữ thì hoãn áp tối đa 3 giây. Vùng bôi đen cũng đồng bộ (`sel` lấy từ `selHl`, máy nhận hiện bằng `mark.selm` xanh nhạt, không tạo vùng chọn của trình duyệt); thanh Look up trên cảm ứng đặt dưới vùng chọn để không đè menu iOS. Highlight làm bằng click (`wordAt`/`infOf`/`hlBetween`/`oneClick`): click một chữ thì tô luôn chữ đó và nhớ làm mốc tạm thời (hết hạn sau 5 giây); click chữ khác thì tô cả vùng từ mốc tới chữ đó; click vào chữ đã tô (hoặc click lại mốc) thì hiện nút Clear sát chữ. Từ tuần 14, desktop (chuột, `DESK`) đổi cách: kéo bôi đen thì tô cả vùng, click chữ thì chỉ tô chữ đó (không còn mốc); cảm ứng giữ cách cũ. Không còn nút Highlight. double click/tap vào chữ là tra từ ngay (`dblLookup`); click đơn trễ 240ms để phân biệt với double. Chỉ áp dụng cho file in-class, không đổi Practice/Mock. Thẻ tra từ ở máy nhận đặt cạnh đúng chữ nhờ `fa` (vị trí chữ, `rectOf`). Nút "Room" ở góc trái dưới để lấy link. Đã làm cho tất cả in-class tuần 13 có Check: IELTS08 Reading, AC12 TN, AC12 ĐGNL, TOEIC10, IELTS08 Listening (Listening chưa thử vì cần server). File in-class mới phải có room ngay khi tạo. Sửa `inclass-room.js` thì tăng `?v=` ở mọi file gọi nó.
- Highlight hai chiều In-class và Practice (từ tuần 14, không làm cho tuần cũ), file chung `class-hl.js`: học viên tô ở Practice thì In-class thấy (lấy `draft.hl` qua `teacher_review`, chỉ học viên đang bật, mỗi người một màu, tên không gắn trên chữ mà rê chuột vào vùng tô thì hiện tên, kèm chú thích màu ở dải tiêu đề READING PASSAGE (`GBClassHl.legend`)); giáo viên tô ở In-class thì Practice thấy (kênh Realtime `ichl-<D.code>` chỉ chứa highlight, màu xanh dương, không gắn nhãn trên chữ mà rê chuột vào thì hiện "Teacher", học viên không xóa được; Practice có chú thích "Của em · Teacher" ở dải tiêu đề (trang ẩn `.ptag` thì đặt ở `#hd .tools`), bấm để ẩn/hiện highlight của mình hoặc của giáo viên (`body.meoff`, `body.ptoff`). Học viên cùng lớp đang mở Practice thấy highlight của nhau: presence mang `{n, c, hl, qq}`, Practice vẽ bạn cùng lớp (khác lớp thì bỏ), màu theo tên (`GBClassHl.colorOf`, In-class dùng cùng màu), rê chuột hiện tên, bấm tên ở chú thích để ẩn/hiện (`p_peeroff`)). Bài đọc (`#passage .pt`) đồng bộ theo vị trí ký tự; khung câu hỏi (`#qs`) đồng bộ theo đoạn chữ đã tô kèm 30 ký tự trước/sau (`GBClassHl.quotes`, `qKeep`) vì khung câu hỏi hai trang khác nhau: Practice lưu vào bản nháp khóa `qq`, In-class gửi `qq` qua kênh. Mỗi cặp In-class/Practice có bài đọc nạp `class-hl.js?v=N` trong `<head>`; In-class gọi `GBClassHl.teacher` và `GBClassHl.paint`, Practice gọi `GBClassHl.student`. Đã làm: IELTS09 Reading, TOEIC Ôn tập HK1 01 và 02. Chỉ học viên đang mở Practice mới được tô màu trên In-class: Practice báo online qua presence trên kênh `ichl-` (`{n: tên, c: lớp}`, cần `student_assignment` trả `class_code`), đóng trang thì tự ẩn; màu giữ theo thứ tự vào. Practice bản cũ (không báo online) vẫn được nhận: bản nháp của em đó thay đổi giữa hai lần In-class lấy `teacher_review` thì coi là đang học 15 phút (`draftWatch`/`isLive`). Chú thích màu có chip "Giáo viên" để tắt/bật highlight của giáo viên (ẩn trên In-class bằng `body.tchoff` và gửi rỗng sang Practice), bấm tên học viên để ẩn/hiện người đó. RPC `teacher_live_classes` (lọc theo lớp) đã làm nhưng hiện không dùng. Sửa `class-hl.js` thì tăng `?v=` ở mọi file gọi nó.

## Khuôn tên bài (chốt 12/2026)

- `assignment_name` theo dạng `Chương trình · Nội dung · Loại`, ví dụ `IE · Reading 09 · Mock test`, `TO · Ôn tập HK1 Đề 02 · Practice test`, `AC12 · TN THPT 14 · Mock test`, `GS8 · Đề cương HK1 01 · Practice test`. Mã chương trình: IE, TO, AC12, GS8–GS11, GT. Không ghi tuần, năm. Số đề 2 chữ số, bài ôn thi học kì luôn có `Đề NN`, đề cương chỉ ghi số (`Đề cương HK1 01`). Loại: `Mock test`, `Practice test` (bài cũ không chia thì bỏ trống hoặc `Lesson`).
- Đăng ký bài ở `index-lib.js` tự tạo tên từ đường dẫn file (`stdName`); file chưa có mẫu thì giữ tên cũ. Bảng Học liệu bỏ phần loại và tiền tố khi hiện tên (cả GS); khối GS hiện ở cột Chương trình (GS08, GS09...).

## Kho Học liệu (từ 11/12/2026)

- `library.html` + `library.js`. Bảng `library_items` (chỉ giáo viên): `program` (GS8–GS12, TN, DGNL, IE, TO, GT), `group_label` (Unit NN, Đề NN, chủ đề), `group_order`, `part`, `part_order`, và hoặc `assignment_id` hoặc `url` + `title` (In-class nằm ở `week_materials`, không có dòng `assignments`).
- Giao từ kho: bài có `assignment_id` gọi `assign_assignment_bulk` rồi `saveClassDates`; In-class ghi `week_materials` kind `slide`.
- Đăng ký file mới vẫn ở Học liệu theo tuần (cũ) `index.html#lib`, rồi thêm vào kho ở `library.html`. Bài cũ chưa đưa vào kho, Bảo quyết sau.

## Supabase

Bảng chính: `grades`, `submissions`, `attendance`, `sessions`, `student_targets`, `student_scores`, `week_materials`, `assignments`, `assignment_classes`. RPC: `student_portal`, `student_grades`, `submit_assignment`, `is_teacher`. Đổi schema phải hỏi Bảo trước.

## Cách làm việc

- Sửa nhỏ, giữ nguyên phần đang chạy tốt. Không tạo file hay bản phụ không cần.
- Sau khi sửa: chạy eslint `no-undef` cho file js đã đổi, rồi báo rõ phần nào chưa kiểm trên trình duyệt thật. Không nói đã kiểm khi chưa kiểm.
- Cuối mỗi việc, liệt kê file đã đổi và tăng `?v=` nào.
- CSS học viên và giáo viên đã tách xong: `shell.css` (khung chung), `student.css` (chỉ trang học viên), `teacher.css` (chỉ trang giáo viên). Menu các trang quản lý nằm ở `nav.js`; trang giáo viên cũng đọc danh sách mục từ đó. Thêm hoặc đổi mục menu chỉ sửa `nav.js`, rồi tăng `nav.js?v=` ở mọi trang gọi nó.
- Hai dòng `week_materials` (id 1, id 3) còn dùng link cũ `github.io/workspace`. Link tự chuyển sang `gb-learninghub.com` và mở được, file có trên GitHub. Có thể đổi sang tên miền mới khi rảnh, không gấp.
- Không bao giờ ghi khoá bí mật (service_role, token Telegram, mật khẩu, khoá API riêng) vào bất kỳ file nào trong repo. Repo này công khai. Chỉ khoá công khai (anon/publishable) của Supabase được nằm trong code. Nếu cần khoá bí mật, hỏi Bảo cách lưu ở phía Supabase, không dán vào file.
- Thư mục `0. My Tutor` bên ngoài (PDF, mp3, tài liệu) không thuộc repo. Không thêm vào git.
