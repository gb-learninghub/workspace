#!/bin/bash
# Chạy đủ bộ kiểm của màn hình soạn, In-class theo lớp, 8 bài cùng lúc (khoảng 4 phút rưỡi, chạy lần lượt mất nửa tiếng).
#   bash tools/check-all.sh              đủ bộ          ONLY='nut|phone' bash tools/check-all.sh   vài bài
#   P=4 ...  số bài cùng lúc             L=<thư mục>    chỗ ghi kết quả từng bài
# Lúc chạy đừng chạy việc nặng khác, bài dễ hết giờ giữa chừng. Trên cloud đặt CHROME trước. Kết quả: file sum và các bài hỏng in ở cuối.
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
[ -n "$ONLY" ] && grep -E "^($ONLY)\|" $L/jobs > $L/j2 && mv $L/j2 $L/jobs
: > $L/sum
one(){ IFS='|' read n e f a <<<"$1"; t=$SECONDS; env $e timeout 1500 node tools/check-$f.mjs $a > $L/$n.log 2>&1; r=$?; echo "$r $n $((SECONDS-t))s" >> $L/sum; }
export LANG=C.UTF-8 LC_ALL=C.UTF-8; export -f one; tr '\n' '\0' < $L/jobs | xargs -0 -P ${P:-8} -I{} bash -c 'one "$1"' _ {}
echo XONG >> $L/sum
echo "$(grep -c '^0 ' $L/sum) bài đạt, $(grep -c '^[1-9]' $L/sum) bài hỏng, chi tiết ở $L"
B=$(grep '^[1-9]' $L/sum | cut -d' ' -f2); for n in $B; do echo "== $n"; grep '✖' $L/$n.log | cut -c1-300 || true; done; [ -z "$B" ]
