---
name: inclass-room-sync
description: Dùng khi làm mới hoặc sửa file In-class (ieltsNN-reading/listening-inclass, ac12-tn/dgnl-NN-inclass, toeicNN-inclass...) của LMS gblearning, để có chạm đáp án tô ngay, số học sinh chọn trên từng đáp án và room đồng bộ nhiều thiết bị (laptop/TV, iPad, điện thoại) theo bản cập nhật 12/2026.
---

# In-class bản cập nhật: tô đáp án ngay và Room

Áp dụng cho mọi file `...-inclass` có câu hỏi và nút Check. Writing in-class (không câu hỏi) không cần. Trên điện thoại, In-class tự thành remote (mục 4).

## 1. Chạm đáp án là tô ngay
- Đúng xanh (`icr`, Listening `ok`), sai đỏ (`icw`, `bad`), chọn lại được, không cần bấm Check.
- Chưa Check: chỉ tô đáp án đang chọn, không lộ đáp án đúng khi chọn sai. Trong `icPaint` dùng `live = !on`. Sau Check đáp án đúng luôn tô xanh.
- Nút Check giữ nguyên cho giải thích, Evidence, kết quả cả lớp. Ô điền từ vẫn tô khi Enter hoặc Check.

## 2. Room (`inclass-room.js`, thư mục gốc repo)
- Nạp `<script src="../../inclass-room.js?v=N"></script>` ngay trước script chính. Cuối `boot()` gọi `GBRoom.mount(D, { scrollers, get, apply })`.
- `get()` trả trạng thái dùng chung (object thuần), `apply(s)` áp lên trang. Kênh Supabase Realtime broadcast `icr-<D.code>`, không dùng bảng, không đổi schema. Máy mới vào tự lấy lại trạng thái.
- Reading, TN, TOEIC, ĐGNL: `get` gồm `p, ans, chk, ev, pop, hl, fc, sel`. Listening: `p, fq, ans, chk, pop` (không có highlight/tra từ).
- `scrollers`: Reading/TN/TOEIC/ĐGNL `[{el:"#qs",at:"#qs .qn"},{el:"#passage",at:"#passage .para"}]`; Listening `[{el:"#pw",at:"#pw .qn"}]`. Neo theo phần tử đầu tiên đang thấy nên khác cỡ màn hình vẫn tới đúng câu/đoạn; sát đầu/cuối thì gửi cờ top/bot; khung đang ẩn thì áp lại khi bấm đổi khung.
- Đồng bộ dữ liệu, không đồng bộ thao tác: máy nhận chỉ vẽ lại, không bấm nút, không tạo vùng chọn trình duyệt (tránh menu iOS), không thêm sổ từ (chỉ máy bấm Look up làm). Máy nhận đang bôi đen hoặc đang gõ thì hoãn áp (tối đa 3 giây).
- Highlight = `state.hl`. Thẻ tra từ = `fc` (từ đang hiện; máy nhận `lookup(w,false)` rồi `drawCards`, đặt thẻ ở vị trí cố định). Vùng bôi đen = `sel` từ `selHl`, máy nhận hiện `mark.selm` xanh nhạt (`applySelm`).
- Nút "Room" góc trái dưới để lấy link (`?s=0000`). Điện thoại (<=700px) chỉ còn chấm tròn ở lề trái.
- Cảm ứng: thanh Look up đặt dưới vùng chọn để không đè menu iOS.
- Highlight bằng click (`oneClick`): click một chữ thì tô luôn chữ đó và nhớ làm mốc tạm thời (hết hạn sau 5 giây); click chữ khác thì tô cả vùng từ mốc tới chữ đó; click vào chữ đã tô thì hiện nút Clear sát chữ. Double click/tap vào chữ là tra từ ngay (`dblLookup`, click đơn trễ 240ms để phân biệt). Không có nút Highlight. Thẻ tra từ ở máy nhận đặt cạnh đúng chữ nhờ `fa` (`rectOf`). Chỉ áp dụng file in-class, không đổi Practice/Mock.

## 3. Số học sinh chọn trên từng đáp án (mặc định, chốt 22/12/2026)
Mọi In-class mới có câu trắc nghiệm đều phải có, mọi chương trình, không đợi Bảo nhắc.
- Mỗi đáp án có nhãn tròn đen ghi số học sinh đang chọn (chỉ số, không dấu cộng), không ai chọn thì ẩn. Hiện ngay, không cần Check. Rê chuột hiện tên, mỗi tên một dòng (`data-names`).
- Reading, TN, ĐGNL, TOEIC: chép `icBadges`, `icCounts` và CSS `.icnb` từ `ielts/de13/ielts13-reading-inclass.html`. `icBadges(n, m, host)` gọi ngay sau `icPaint` trong `icDecorate`; `icCounts()` gọi đầu `icVerdicts`. Dạng `mcq` và `multi`. Cập nhật chữ bằng `.data` để không kích MutationObserver.
- Listening: chép `icBadges` và CSS `.icnb` từ `ielts/de13/ielts13-listening-inclass.html`. Gọi đầu `icPaint` và trong `icPoll`. `icPoll` phải luôn chạy ở mọi tab, không chỉ tab In-class.
- Listening "Choose TWO/THREE" (`.mrow.multi .cb`): đếm theo cả nhóm câu; số để ở `data-c`, CSS vẽ bằng `:before`, không ghi vào chữ của nút vì `icPaint` đọc chữ A, B, C từ đó.
- Các dạng khác (True/False/Not Given, nối đoạn, nối tiêu đề, điền từ, bảng): `GBHere.show(root, items, norm)` trong `inclass-here.js`. `items` gồm `{n, ans: [[câu trả lời, tên]], chips, bank}`; `chips` là các nút chọn (số em ở góc, rê vào số hiện tên, câu đó không có nút Students), `bank` là `[[mã, nội dung]]` của dạng kéo thả. Với câu không có `chips`, `show` tự thêm nút "Students" (`.icst`, chữ và số nằm trong CSS để không lệch highlight) và gom với nút Check thành cặp `.icpr` ở vị trí cố định (hàm `layout`: câu một dòng, dòng ghi chú hoặc bước sơ đồ có một ô trống thì mép phải; ô bảng thì dòng cuối ô; đoạn tóm tắt hoặc dòng nhiều ô trống thì ngay sau ô điền); file In-class chỉ cần tạo nút Check như khuôn, không tự đặt vị trí. Bài chỉ có trắc nghiệm (AC12) vẫn phải gọi `GBHere.show(qs, [], icCan)` cuối `icCounts`, trong lượt vẽ của trang; gọi từ ngoài thì hai bên vẽ lại nhau liên tục. Rê chuột hoặc chạm vào nút này (vùng hover duy nhất, không gắn vào số câu) thì hiện khung `.icqp` ghi từng câu trả lời, số em và tên. Không chèn dòng câu trả lời vào đề. Mỗi câu chỉ hiện một số câu: số lặp ở đầu dòng (`.rn`) bị ẩn trong `inclass-here.js`. Mẫu: IELTS 13 Reading và Listening. Sửa file này thì tăng `?v=` ở mọi In-class và hai khuôn.
- Khung In-class không có bảng bài làm, chỉ có danh sách học sinh được giao bài, bấm tên để đậm/nhạt, không ghi lớp (chốt 22/12/2026). Nạp `inclass-here.js?v=N` ngay sau `class-hl.js`. `GBHere.start(D.sb, mã giáo viên, mã bài, vẽ lại)` lấy danh sách từ RPC `teacher_roster` mỗi 60 giây (Reading, TN, ĐGNL gọi trong `icPoll`; Listening gọi qua `icRoster`). `GBHere.list` vẽ khung (`renderNotes` / `icPanels`, `_n` là số em), `GBHere.on("tên|lớp")` cho biết em có đang đậm không (`isOn` / `icFilter`). Em đang mở Practice tự đậm (presence `ichl-`, file này tự nghe qua `GBClassHl.teacher`), em không mở thì nhạt. Mọi số đếm chỉ tính em đang đậm. Listening vẫn giữ tab Script.
- Kiểm trên bản sao có `fetch` giả và `inclass-room.js` rỗng: số đúng ở mọi part, đổi đáp án thì số đổi mà không cần Check, Check câu Choose TWO vẫn tô đúng chữ.

## 4. Remote trên điện thoại (`inclass-remote.js`, 26/12/2026)
- Nạp `<script src="../../inclass-remote.js?v=N"></script>` ngay sau `inclass-room.js`. Khai báo `window.GBIC` ngay trước `icStart();` (chép từ `ac12/tn15/ac12-tn-15-inclass.html` hoặc `ielts/de13/ielts13-reading-inclass.html`), Listening thì ngay trước `GBRoom.mount` (chép từ `ielts/de13/ielts13-listening-inclass.html`).
- Key và tên em chỉ vẽ trên điện thoại, không đưa vào `get()` của Room.
- `GBIC` phải có `ans()` (trả đúng object đáp án của trang) và `redo()` (vẽ lại trang) để chọn, nhập đáp án từ remote; cách ghi từng dạng nằm ở `put`, phải khớp với lúc bấm thẳng trên trang. Bài đọc trong remote là chính `#app #main #passage` và `#qs` của trang, giữ nguyên các id này.
- Tô chữ từ remote cần `GBIC` có `qw: qWalk, hls: function () { return state.hl; }, tint: setHl` (Listening không cần); bộ lọc của `qWalk` phải bỏ qua `.icnb,.shleg`. Từ đã điền tự vào chỗ trống trong bài đọc (`fill`), bằng CSS, không đổi chữ.
- Dạng câu mới (kind mới) thì thêm vào hàm `item` trong `inclass-remote.js`, class trong remote có tiền tố `r-`.
- Thử ở 430px với học sinh giả: mọi câu có chữ đề, có đáp án đúng, có tên em; rồi thử hai khung chung Room.

## 5. Giao diện phẳng (31/12/2026)
- Trước `</head>` nạp `../../soan/phang.css?v=N`, `../../soan/phang-ic.css?v=N` và gắn class `is-ic` (IELTS thêm `is-ie`) cho thẻ html, chép từ `ielts/de13/ielts13-reading-inclass.html`. Không đặt lại bo góc, pill, thẻ trắng trong từng file.

## Sau khi sửa
- Chạy `node tools/check-inclass.mjs <tên đề>` trong repo: In-class phải giống hệt Practice và Mock (chữ đề, lời dẫn, bảng giải thích, nút chọn). `git push` cũng tự chạy và chặn nếu lệch; kiểm `git config core.hooksPath` ra `.githooks`, không dùng `--no-verify`, không nới bộ kiểm để cho qua.
- Sửa `inclass-room.js` thì tăng `?v=` ở mọi file in-class gọi nó.
- Kiểm bằng Playwright hai cửa sổ cùng context (BroadcastChannel). Listening cần server nên chưa kiểm được trong sandbox. Báo rõ phần chưa thử: thiết bị thật, Supabase Realtime thật, eslint `no-undef`.
