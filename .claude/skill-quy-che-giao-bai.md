## Quy chế giao bài IELTS, TOEIC, AC12 (chốt 2026-12-01, thay cho cách đặt tên cũ)

- Mỗi bài có 3 file cùng tên gốc trong thư mục bộ đề (`ielts/deNN/`, `toeic/deNN/`, `ac12/tnNN/`...; bài cũ ở `<lớp>/wNN/`):
  - `...-mock.html`: bài tập (homework), mã `...-Mock`, có chấm điểm.
  - `...-practice.html`: bài học (lesson), mã `...-Practice`, không tính điểm, cho làm lại.
  - `...-inclass.html`: slide, chỉ giáo viên, chạy bằng mã 0000, dùng chung mã với Practice để đọc kết quả Practice.
  Đặt đúng đuôi, sai đuôi thì bảng Học liệu không gom một hàng và khóa không chạy.
- Học viên chỉ mở được Practice khi đã nộp đủ các part Mock, hoặc đang trong buổi học của lớp (từ 10 phút trước giờ bắt đầu đến 5 phút sau giờ kết thúc, giờ Việt Nam, bỏ buổi hủy). Mã 0000 luôn mở. Phía Supabase đã có hàm practice_open, không cần làm thêm trong file HTML.
- Giao bài hàng loạt ở trang Học liệu: mỗi lớp tự giữ ngày trùng buổi học thật. Không chọn ngày thì tính mọi buổi học của lớp trong tuần.
- Trang Practice cần: thông báo "chưa mở" bằng tiếng Việt khi lỗi practice_not_open, và tự kiểm tra lại mỗi 60 giây rồi tự vào bài. Màn hình nhập mã bằng tiếng Việt.
- Áp dụng cho IELTS (Reading, Listening, Writing), TOEIC (Listening, Reading), AC12 (TN THPT, ĐGNL V-ACT).
