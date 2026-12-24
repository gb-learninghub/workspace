# Soạn đề trong Học liệu

Ngày: 24/12/2026 · Trạng thái: Bảo đã duyệt 24/12/2026

Bảo chốt 24/12/2026: Soạn đề nằm trong Học liệu, dùng chung cho mọi chương trình; đăng đề không tự giao, Bảo tự giao cho lớp sau.

## Vì sao

Hiện mỗi đề mới phải nhờ Claude dựng ba file HTML, đẩy lên GitHub rồi đăng ký vào Supabase. Sửa một chữ cũng đi lại đường đó. Bảo muốn tự làm: đưa file đề và file key như bình thường, xem lại, chỉnh theo ý mình, bấm Đăng là xong.

## Mục tiêu

- Thả file đề và file key (Word), trang tự tách phần, câu, đáp án, giải thích. Không phải đánh dấu gì trong file.
- Sửa thẳng trên trang, kể cả sau khi đã đăng.
- Bấm Đăng một lần là có đủ Mock, Practice, In-class, đáp án và chỗ trong kho.
- Một chỗ soạn dùng chung cho mọi chương trình trong kho, kể cả chương trình Bảo tự thêm.
- Học sinh thấy bài giống hệt các đề cùng chương trình đang có.

## Dùng chung cho mọi chương trình

Chỗ soạn, lưu nháp, đăng, bản cũ, chấm lại là một, không làm riêng từng chương trình. Chỉ có hai thứ khác nhau: **dạng câu** và **khung trang bài** (mỗi chương trình giữ giao diện đang có).

Đã soát các file trong repo để xếp thứ tự mở. Chọn chương trình thì thấy đủ danh sách ngay từ đầu, cái nào chưa mở thì ghi "Chưa mở" và chưa bấm được.

| Đợt | Chương trình | Dạng câu cần có |
|---|---|---|
| 1 | TN THPT, V-ACT, TOEIC | Trắc nghiệm A, B, C, D, có hoặc không có bài đọc |
| 2 | Global Success (AC06 đến AC12), chương trình tự thêm | Thêm: điền từ, nối tiêu đề, bài viết, phần nghe có audio |
| 3 | IELTS Reading, Writing | Thêm: True/False, Yes/No, nối đoạn, chọn nhiều đáp án, bảng, ghi chú, tóm tắt; đề Writing có hình |
| 4 | IELTS Listening | Thêm: bảng, bản đồ, script, audio theo part |

TOEIC trong đợt 1 là phần trắc nghiệm đọc như các đề ôn hiện có. Giao tiếp đang là dạng bài giảng, trò chơi, không phải đề, nên chưa có đợt; nếu Bảo cần soạn đề cho Giao tiếp thì dùng dạng câu của đợt 2.

## Không làm

- Đọc PDF, file .doc đời cũ.
- Chuyển đề cũ vào đây. Các đề đó vẫn là file trên GitHub.
- Tự viết giải thích hay tiêu đề thay Bảo. File thiếu gì thì trang báo thiếu.
- Tự giao bài cho lớp.
- Thêm, bớt hoặc đổi thứ tự câu của đề đã có em nộp. Đề Nháp sai cấu trúc thì sửa file Word rồi thả lại.

## Không được để xảy ra

- Học sinh thấy đề đang soạn dở, hoặc thấy bản sửa chưa xong.
- Đáp án, giải thích, dẫn chứng lọt xuống máy học sinh khi làm Mock.
- Đăng nửa chừng: có Mock mà thiếu đáp án, hoặc có bài mà không có trong kho.
- Sửa đáp án làm điểm cũ sai mà Bảo không biết.
- Các đề cũ bị ảnh hưởng.

## Bảo sẽ thấy gì

Soạn đề nằm trong trang **Học liệu**, không có mục menu riêng.

```
Học liệu
 Kho học liệu                      [ Soạn đề ] [ Thêm vào kho ]
 AC12   [ Global Success | V-ACT & TN THPT ]
 ▸ Đề 15   2/2 phần                          Đã giao   Giao
 ▾ Đề 16   Nháp                                     Soạn tiếp
```

- Nút **Soạn đề** luôn có ở đầu khung kho, chương trình nào cũng thấy. Đang xem chương trình nào thì ô Chương trình chọn sẵn chương trình đó, đổi được.
- Đề đang soạn nằm ngay trong danh sách với nhãn **Nháp**, chỉ Bảo thấy.
- Đề đã đăng: bấm tên như hiện nay, cửa sổ mở ra có thêm nút **Sửa nội dung**. Đề cũ không có nút này.
- Màn hình soạn mở ngay trong trang Học liệu, menu trái giữ nguyên, nút "‹ Học liệu" để quay về. Tải lại trang vẫn ở đúng đề đang soạn.

### Các bước

1. **Chọn chỗ và thả file.** Chọn Chương trình, rồi Đề (tự lấy số kế tiếp) hoặc Unit, Phần. Chỗ đã có bài thì báo, không ghi đè.
2. **Xem và sửa.** Giao diện như bản nháp Bảo đã chốt: mỗi phần một tab, bài đọc bên trái, câu hỏi bên phải; bấm vào chữ để sửa, bấm chữ cái để đổi đáp án, bôi đen để in đậm, nghiêng, gạch chân, gắn dẫn chứng.
3. **Chỗ nên xem.** Hai nhóm:
   - Phải sửa mới đăng được: thiếu câu, thiếu đáp án, thiếu nội dung lựa chọn, key ghi hai đáp án khác nhau cho một câu.
   - Nên xem, vẫn đăng được: bài đọc chưa có tiêu đề, chưa có giải thích, giải thích chỉ ghi "Đoạn 1".
4. **Xem như học sinh.** Mở khung Mock, Practice hoặc In-class thật với nội dung đang soạn, bản máy tính hoặc điện thoại. Không ghi gì lên server, không vào room của lớp.
5. **Đăng.**

### Đăng không tự giao

Đăng xong thì đề nằm trong kho Học liệu, **chưa lớp nào thấy**. Khi cần, Bảo bấm nút **Giao** của Đề đó như hiện nay: chọn lớp, bỏ từng em, tuần, hạn nộp.

Kho hiện có quy tắc tự giao mọi bài trong kho cho lớp đang học đúng chương trình. Đề soạn ở đây được đánh dấu để đứng ngoài quy tắc đó, kể cả khi sau này có lớp mới. Bài cũ và bài đăng ký theo đường cũ vẫn tự giao như đang chạy.

In-class của đề có ngay ở trang giáo viên sau khi đăng, không cần giao.

### Sửa đề đã đăng

Trang giữ hai bản: **bản đang sửa** và **bản học sinh đang thấy**. Bảo sửa tới đâu tự lưu tới đó, học sinh chưa thấy gì. Bấm **Cập nhật** thì bản sửa mới thay bản cũ. Em nào đang mở bài thì tải lại trang mới thấy.

| Sửa gì | Khi bấm Cập nhật |
|---|---|
| Chữ, giải thích, tiêu đề, dẫn chứng | Thay luôn, điểm giữ nguyên |
| Đáp án đúng, chưa ai nộp | Thay luôn |
| Đáp án đúng, đã có em nộp | Hiện số em bị đổi điểm, tên và điểm cũ, điểm mới. Chọn **Chấm lại** hoặc **Giữ điểm cũ** |

Mỗi lần Đăng hoặc Cập nhật thì bản trước được cất lại, giữ 10 bản gần nhất. Mục **Bản cũ** cho xem ngày giờ và khôi phục. Khôi phục chỉ đưa về bản đang sửa, học sinh chưa thấy cho tới khi bấm Cập nhật.

Nút **Tải về** lưu đề ra một file trên máy để Bảo cất riêng, thả lại vào trang là mở được.

Đề Nháp xóa được hẳn (có hỏi lại). Đề đã đăng thì không có nút xóa ở đây; bỏ khỏi kho làm như hiện nay.

## Các cách đã cân nhắc

1. **Nội dung ở Supabase, khung dùng chung trên GitHub (chọn).** Đăng và sửa có hiệu lực ngay, không đụng GitHub. Đổi lại phải thêm bảng và sửa vài trang đang nhận bài theo tên file.
2. Trang tạo ra file HTML cho Bảo tải về rồi tự đưa lên GitHub. Không đổi Supabase, nhưng mỗi lần sửa phải làm lại ba file. Không đạt mục tiêu chủ động.
3. Trang tự đẩy file lên GitHub. Phải giữ khoá GitHub ở server, đăng xong chờ vài phút, đề và lịch sử đề nằm công khai.

## Bên trong

### Dữ liệu mới trên Supabase (cần Bảo duyệt vì đổi schema)

**`exam_docs`**, mỗi đề một dòng:

| Cột | Nội dung |
|---|---|
| `id`, `program`, `group_label`, `part` | Mã, chương trình, Đề hoặc Unit, phần (Reading, Đề ôn tập...). Ba cột sau không trùng cả bộ |
| `format` | Khung trang bài dùng cho đề này |
| `draft` | Bản đang sửa: phần, bài đọc, câu, lựa chọn, đáp án, giải thích, dẫn chứng |
| `live` | Bản học sinh đang thấy, **không có** đáp án, giải thích, dẫn chứng |
| `live_teacher` | Dẫn chứng cho In-class |
| `rev` | Số lần lưu, để biết đề đã bị máy khác sửa |
| `published_at`, `updated_at` | Trống `published_at` là Nháp |

**`exam_versions`**: `exam_id`, `saved_at`, `content`. Tự xóa bản thứ 11 trở đi.

**`library_items`** thêm cột `auto_assign`, mặc định `true` nên bài cũ giữ nguyên; đề soạn ở đây ghi `false`. `bank_sync` bỏ qua dòng `false`.

Hai bảng mới bật RLS, chỉ giáo viên đăng nhập (`is_teacher()`) đọc và ghi. Đáp án và giải thích khi đăng được chép vào `assignment_keys` như mọi bài hiện nay, nên phần chấm điểm và Xem lại không phải đổi.

Ước tính dung lượng: khoảng 50 KB mỗi đề, tối đa khoảng 0,5 MB nếu đủ 10 bản cũ. Database đang dùng 21 MB (đo 24/12/2026).

### Hàm mới

- `exam_publish(id, regrade)`: chỉ giáo viên. Kiểm lại ở phía server là số câu liền mạch và câu nào cũng có đáp án, rồi làm tất cả trong một lần, lỗi giữa chừng thì hủy hết: cất bản cũ, cập nhật `live`, ghi hai dòng `assignments` (Mock homework, Practice lesson; mã và tên theo khuôn đang dùng của từng chương trình, ví dụ `AC12 · TN THPT 16 · Mock test`), hai dòng `assignment_keys`, các dòng `library_items`, và chấm lại nếu Bảo chọn. Không ghi `assignment_classes`. Gọi lại lần hai không sinh dòng trùng.
- `exam_regrade_preview(id)`: chỉ giáo viên. Trả danh sách em bị đổi điểm, chưa ghi gì.
- `student_exam(mã học sinh, mã bài)`: trả `live`. Cùng điều kiện với `student_assignment`: em đang học, bài đã giao cho lớp, không nằm trong `assignment_excluded`.
- `teacher_exam(mã giáo viên, mã bài)`: trả `live` và dẫn chứng cho In-class. Kiểm mã giống `teacher_review`.

### Khung trang

Mỗi chương trình ba trang, tách từ đề mới nhất đang chạy của chính chương trình đó. Ví dụ TN THPT:

- `soan/tn-mock.html?d=16`
- `soan/tn-practice.html?d=16`
- `soan/tn-inclass.html?d=16`

Đợt 1 có thêm `soan/dgnl-...` và `soan/toeic-...`. Thêm đề mới không thêm file nào.

Trang hỏi mã (hoặc lấy từ link), tải nội dung, rồi mới chạy phần làm bài. Không tải được thì báo rõ và có nút thử lại, không hiện đề trống. Trang soạn dùng lại đúng ba khung này cho Xem như học sinh.

Kho lưu link In-class vào một dòng `library_items` có `url`. TN và V-ACT cùng số đề thì mục In-class hiện hai link riêng trong cùng một Đề, chưa gộp thành một trang tab. IELTS sang đợt 3, 4 thì các kỹ năng của một đề phải chung một trang tab, đúng quy chế In-class.

### Chỗ phải sửa ở trang có sẵn

Các đoạn dưới đang bỏ phần sau dấu `?` của link, nên mọi đề soạn ở đây sẽ bị coi là một. Thêm một hàm chung trong `lms.js` giữ lại số đề, rồi thay ở:

- `student.js`: hai chỗ ghép Mock với Practice trong cửa sổ Thông báo.
- `class.html`: `stemOf`, `icOf` (nút Mở In-class) và chỗ dựng cột Bảng điểm.
- `inclass-room.js`: link vào room đang bỏ `?d=`, phải giữ lại.

Ngoài ra:

- `teacher.js`: `icPlace` xếp chỗ In-class theo dòng kho, kiểm lại với link mới.
- `library.html`, `library.js`: nút Soạn đề, hàng Nháp, nút Sửa nội dung. Phần soạn nằm ở file mới `exam-editor.js`, phần đọc Word ở `exam-import.js`, chỉ nạp khi mở Soạn đề.
- `tools/check-inclass.mjs`: kiểm từng bộ khung bằng một đề mẫu giả, để khung lệch nhau thì vẫn bị chặn lúc push.
- `CLAUDE.md`: ghi quy trình mới, và quy định đề soạn ở đây không có file riêng trong repo.

Ghi chú và highlight của học sinh lưu theo khoá riêng từng đề (ví dụ `ac12/tn16/ac12-tn-16-mock.html` và `...-practice.html`), cùng dạng với đề cũ. Khung Dạng bài cần luyện chia TN THPT và V-ACT theo khoảng câu nên tự đúng với đề mới. Global Success và IELTS đang đọc dạng câu từ file bài, nên đợt 2 và 3 phải cho `lms-kinds.js` lấy từ nội dung đề.

### Đọc file Word

Đọc ngay trên máy Bảo, file gốc không gửi đi đâu.

Mỗi chương trình một cách đọc, dùng chung phần mở file Word. Cách đọc TN THPT đã thử với 50 đề 2027; các chương trình khác phải thử với file thật của Bảo trước khi mở.

- File đề (TN THPT): chia phần theo dòng "Read the following..." hoặc "Mark the letter...", câu theo "Question N", lựa chọn theo A. B. C. D. Giữ in đậm, nghiêng, gạch chân.
- File key: đọc bảng đáp án và dòng "Câu N. B – ...". Có cả hai thì so với nhau, lệch thì báo.
- Nội dung chữ được lọc, chỉ giữ đậm, nghiêng, gạch chân, xuống dòng.

### Mất mạng, hai máy

- Tự lưu bản đang sửa sau khi ngừng gõ. Mất mạng thì giữ tạm trên máy và báo "Chưa lưu", có mạng thì lưu tiếp.
- Mở cùng một đề ở hai máy: máy lưu sau được báo đề đã đổi ở máy khác, không ghi đè âm thầm.

### Mức kín của đề

Nội dung đề không còn nằm công khai trên GitHub; phải có mã học sinh được giao bài mới tải được. Giới hạn cần biết: In-class vẫn mở bằng mã giáo viên `0000` như hiện nay, ai biết mã này thì xem được đề và phần dành cho giáo viên. Đổi mã đó là việc riêng, không nằm trong bản này.

## Thứ tự làm

Đợt 1, TN THPT trước rồi tới V-ACT, TOEIC:

1. **Soạn và lưu nháp** trong Học liệu, làm chung cho mọi chương trình. Bảo dùng thử được ngay, học sinh không thấy gì.
2. **Khung trang** và Xem như học sinh.
3. **Đăng**, kèm các chỗ sửa ở trang có sẵn.
4. **Cập nhật, chấm lại, bản cũ, tải về.**

Xong bước nào Bảo xem bước đó rồi mới qua bước sau. Đợt 2, 3, 4 chỉ thêm dạng câu, cách đọc file và khung trang; mỗi đợt có bản thiết kế ngắn riêng cho phần thêm. Audio và hình của các đợt sau chốt chỗ lưu ở bản thiết kế của đợt đó.

## Kiểm thế nào là xong

- 50 cặp đề 2027 và các cặp TN THPT 2026 Tuần 06 đến 14: đủ 40 câu, 4 lựa chọn, 40 đáp án, mọi chỗ trống trong bài đọc có số câu tương ứng. V-ACT và TOEIC thử với các cặp file đang có trong máy Bảo.
- Đưa Đề 15 vào thử: chữ hiện ở Mock, Practice, In-class giống hệt file Đề 15 đang chạy.
- Gọi `student_exam` bằng mã học sinh: không có đáp án, giải thích, dẫn chứng. Em lớp khác, em bị loại, đề Nháp: đều bị từ chối.
- Ngắt giữa lúc Đăng: không để lại dòng nào dở dang. Đăng hai lần: không có dòng trùng.
- Hai đề soạn cùng lúc: Mock, Practice, In-class, room, ghi chú không lẫn nhau ở trang học viên, trang giáo viên, trang lớp.
- Đổi một đáp án khi đã có bài nộp: số em và điểm mới đúng; chọn Giữ điểm cũ thì không điểm nào đổi.
- Đăng xong: không lớp nào có đề, `assignment_classes` không có dòng mới; tạo hay đổi lớp cũng không làm đề tự giao. Bấm Giao thì đúng lớp đó thấy.
- Bài kho cũ vẫn tự giao như trước.

## Đã xác nhận trên Supabase (24/12/2026, chỉ đọc)

- `submissions` giữ câu trả lời (`answers`) và kết quả từng câu (`results.items`), nên chấm lại được. `submit_assignment_part` chỉ ghi vào `submissions`, không chép điểm sang `grades`. Chấm lại phải sửa cả `score` và `results`, dùng cùng cách so đáp án (`ans_loose`).
- `bank_sync` tự giao cho **mọi chương trình** khớp mã lớp, chạy khi thêm hoặc sửa dòng kho và khi thêm hoặc sửa lớp. Thêm điều kiện `li.auto_assign` vào câu lệnh của hàm này là đủ.
- `student_assignment` đòi bài phải có dòng `assignment_keys`; mã `0000`, `0001` xem được cả bài chưa giao. `student_exam` phải tự quyết với hai mã này: chỉ nhận mã học sinh thật và `0001`.
- `teacher_review` kiểm mã bằng bảng `teacher_pass` và trả luôn đáp án cho In-class.
- Khoá file của sổ từ chỉ là chữ, không ràng buộc với file có thật.
- Mã bài theo mẫu `tn2627-15-Mock`, `dgnl2627-15-Practice`; `skill` của Mock là `thpt`, `dgnl`, của Practice để trống; `program` là `ac12`.

## Claude tự quyết, Bảo xem lại giúp

- Mở dạng câu theo bốn đợt, TN THPT, V-ACT, TOEIC trước.
- Chỉ đề soạn ở đây đứng ngoài quy tắc tự giao; bài cũ giữ nguyên.
- Thiếu tiêu đề, thiếu giải thích vẫn cho đăng.
- Giữ 10 bản cũ.
- Đề đã đăng không có nút xóa trong Soạn đề.
- Màn hình soạn thiết kế cho máy tính; điện thoại sửa được chữ và đáp án.
