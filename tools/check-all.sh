#!/bin/bash
# Kiểm nhẹ (Bảo yêu cầu 02/01/2027): chỉ chạy bài liên quan tới file vừa sửa so với bản trên web, từng bài một, nhường máy cho việc khác.
#   bash tools/check-all.sh              bài liên quan      XEM=1 ...  chỉ in tên bài sẽ chạy, không chạy
#   ONLY='nut|phone' ...                 chọn bài           DU=1 ...   đủ bộ (lâu và nặng, chỉ chạy lúc Bảo không dùng máy, hoặc trên cloud)
#   P=4 ...  số bài cùng lúc (máy Bảo 8GB RAM, để 1)        L=<thư mục>  chỗ ghi kết quả từng bài
# Ngắt giữa chừng thì bài đang chạy và Chrome của nó cũng tắt (check-nen.cjs). Trên cloud đặt CHROME trước. Kết quả: file sum và các bài hỏng in ở cuối.
cd "$(dirname "$0")/.."; L=${L:-$(mktemp -d)}; mkdir -p "$L"; export L
cat > $L/jobs <<'J'
base||exam-editor|
word||exam-editor|--word
phone||exam-editor|--phone
edit||exam-editor|--edit
nut||exam-editor|--nut
dang||exam-editor|--dang
scan||exam-editor|--scan
khung||exam-editor|--khung
tach||exam-editor|--tach
nhieu||exam-editor|--nhieu
nhieu-goc|NHIEU_PART=goc|exam-editor|--nhieu
nhieu-bo|NHIEU_PART=bo|exam-editor|--nhieu
nhieu-tu|NHIEU_PART=tu|exam-editor|--nhieu
ly||exam-editor|--ly
hoc||exam-editor|--hoc
tukho||exam-editor|--tukho
lyie-doc|LI=rd|exam-editor|--lyie
lyie-nghe|LI=ls|exam-editor|--lyie
lyie-viet|LI=wr|exam-editor|--lyie
lyie-noi|LI=sp|exam-editor|--lyie
loat||exam-editor|--loat
dekey||exam-editor|--dekey
trong||exam-editor|--trong
J
for p in rd ls wr; do echo "ielts-$p|IE_PART=$p|exam-editor|--ielts"; done >>$L/jobs
for p in gs wr rd ls o; do echo "hinh-$p|HINH_PART=$p|exam-editor|--hinh"; done >>$L/jobs
for p in tn gs ie go; do echo "them-$p|THEM_PART=$p|exam-editor|--them"; done >>$L/jobs
for p in tn rd ls wr; do echo "keo-$p|KEO_PART=$p|exam-editor|--keo"; done >>$L/jobs
for p in tn va gs to rd ls wr; do echo "gom-$p|GOM_PART=$p|exam-editor|--gom"; done >>$L/jobs
for p in de reading listening writing khac; do echo "soan-$p|SOAN_PART=$p|soan|"; done >>$L/jobs
for p in buoi moi hw lop teacher; do echo "$p||$p|"; done >>$L/jobs
# file nào đổi thì chạy bài nào; file chung của màn hình soạn (exam-editor.js, library.js) chạy ba bài chính: base, edit, dang
bai(){ case "$1" in
  exam-editor.js|exam-editor.css|exam-tools.js|exam-preview.js|library.js|library.html|library-programs.js) echo base edit dang;;
  exam-store.js|exam-publish.js) echo base dang nhieu;;
  exam-ops.js) echo them-tn them-gs them-ie them-go;;
  exam-import.js|exam-check.js) echo base gom-tn gom-gs;; exam-ielts.js|exam-preview-ie.js) echo ielts-rd ielts-ls ielts-wr;;
  exam-same.js) echo loat;; exam-pdf.js|exam-word.js) echo loat;; exam-ocr.js) echo scan;; exam-fmt.js|exam-fmt.css) echo word;;
  exam-frame.js) echo khung;; exam-split.js) echo tach;; exam-pos.js) echo nut;; exam-look.js|exam-phone.js) echo phone;;
  exam-pic.js) echo hinh-gs hinh-wr;; exam-spot.js) echo hinh-o;; exam-hard.js) echo tukho;; exam-theory.js) echo ly;; exam-lesson.js) echo ly hoc;; soan/ly.css) echo hoc lyie-doc;;
  save-submit.js) echo soan-de moi lyie-doc lyie-nghe lyie-viet lyie-noi;; exam-drag.js) echo soan-reading;; exam-answers.js|exam-notes.js|exam-retry.js|exam-open.js|exam-say.js|exam-audio.js|exam-line.js|exam-root.js|exam-words.js) echo soan-de soan-khac;;
  soan/nghe.*) echo soan-listening;; soan/doc.js|soan/doc-lesson.html) echo ly;; soan/run.js|soan/de-*|soan/khung.css|soan/phang*.css) echo soan-de soan-reading soan-listening soan-writing soan-khac hoc;;
  inclass-remote.js|inclass-room.js|inclass-here.js|inclass-focus.js) echo soan-khac lop;; inclass.html|lms-ic.js|lms-word.js) echo lop teacher;;
  teacher.html|teacher.js|teacher.css) echo teacher hw;; lms-hw.js|lms-todo.js) echo hw;; class-hl.js) echo moi;;
  student.html|student.js|student.css|student-flat.css) echo buoi;; gb-code.js) echo buoi moi;; lms.js|lms.css|shell.css) echo base teacher buoi;;
  tools/check-exam-editor.mjs|tools/check-nen.cjs) echo base;; tools/check-soan.mjs) echo soan-de;; tools/check-*.mjs) basename "$1" .mjs | sed 's/^check-//';;
esac; }
if [ -z "$ONLY$DU" ]; then
  F=$( (git diff --name-only origin/main; git ls-files --others --exclude-standard) | sort -u); ONLY=$(for f in $F; do bai "$f"; done | tr ' ' '\n' | grep . | sort -u | paste -sd'|' -)
  [ -z "$ONLY" ] && { echo "File vừa sửa không thuộc bài kiểm nào, không phải chạy."; exit 0; }
fi
[ -n "$ONLY" ] && { grep -E "^($ONLY)\|" $L/jobs > $L/j2; mv $L/j2 $L/jobs; }
echo "Chạy $(grep -c . $L/jobs) bài: $(cut -d'|' -f1 $L/jobs | paste -sd' ' -)"; [ -n "$XEM" ] && exit 0
: > $L/sum
one(){ IFS='|' read n e f a <<<"$1"; t=$SECONDS; env $e nice -n 10 timeout 900 node tools/check-$f.mjs $a > $L/$n.log 2>&1 & c=$!; echo $c >> $L/pid; wait $c; r=$?; echo "$r $n $((SECONDS-t))s" >> $L/sum; }
dung(){ trap - INT TERM HUP; kill $X 2>/dev/null; kill $(cat $L/pid) 2>/dev/null; echo "Đã ngắt, kết quả tới lúc này ở $L/sum"; exit 130; }
trap dung INT TERM HUP; : > $L/pid
export LANG=C.UTF-8 LC_ALL=C.UTF-8; export -f one; tr '\n' '\0' < $L/jobs > $L/j0; xargs -0 -P ${P:-1} -I{} bash -c 'one "$1"' _ {} < $L/j0 & X=$!; wait $X
echo XONG >> $L/sum
echo "$(grep -c '^0 ' $L/sum) bài đạt, $(grep -c '^[1-9]' $L/sum) bài hỏng, chi tiết ở $L"
B=$(grep '^[1-9]' $L/sum | cut -d' ' -f2); for n in $B; do echo "== $n"; grep '✖' $L/$n.log | cut -c1-300 || true; done; [ -z "$B" ]
