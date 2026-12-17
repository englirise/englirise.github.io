#!/usr/bin/env bash
# ضغط ملفات الصوت والفيديو في bucket lesson-files (egress أقل)
#
# ليه: الاستوريج في سوبابيز بيمثل ~63% من الـegress، وكل تشغيل لملف بينزّل
# الملف كامل تاني (سوبابيز بتبعت private, no-cache على كل حاجة، ومفيش كاش
# لا في المتصفح ولا على Cloudflare). فتصغير الملف نفسه هو اللي بيوفّر فعلاً.
#
# الاستخدام (بعد ما دورة الفوترة تتجدد — التنزيل نفسه بيتحسب egress):
#   SUPABASE_URL=... SUPABASE_SERVICE_KEY=... ./scripts/compress-lesson-media.sh --apply
# من غير --apply بيطبع الخطة والأحجام المتوقعة وبس، ومش بينزّل ولا بيرفع حاجة.
#
# الصوت: 64kbps أحادي (كافي للاستماع وتدريبات الفهم)
# الفيديو: 480p H.264 CRF 28 + صوت 64kbps
set -euo pipefail
APPLY=0
[ "${1:-}" = "--apply" ] && APPLY=1
: "${SUPABASE_URL:?SUPABASE_URL مطلوب}"
: "${SUPABASE_SERVICE_KEY:?SUPABASE_SERVICE_KEY مطلوب}"
: "${DATABASE_URL:?DATABASE_URL مطلوب}"
BUCKET=lesson-files
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

psql "$DATABASE_URL" -At -F'|' -c "
  select name, (metadata->>'size')::bigint
    from storage.objects
   where bucket_id='$BUCKET' and archived_at is null
     and (name like 'listening/%.mp3' or name like 'week-plan/%.mp4')
   order by name" > "$WORK/list.txt"

total_before=0; total_after=0
while IFS='|' read -r name size; do
  [ -z "$name" ] && continue
  base=$(basename "$name")
  src="$WORK/$base"; out="$WORK/out-$base"
  if [ "$APPLY" = "0" ]; then
    case "$name" in
      *.mp3) echo "would compress  $name  $((size/1024))KB -> ~$((size/1024*55/100))KB (64k mono)" ;;
      *.mp4) echo "would compress  $name  $((size/1024))KB -> ~$((size/1024*45/100))KB (480p crf28)" ;;
    esac
    total_before=$((total_before+size)); total_after=$((total_after + size*50/100))
    continue
  fi
  curl -sf "$SUPABASE_URL/storage/v1/object/$BUCKET/$name" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" -o "$src"
  case "$name" in
    *.mp3) ffmpeg -hide_banner -loglevel error -y -i "$src" -ac 1 -b:a 64k "$out" ;;
    *.mp4) ffmpeg -hide_banner -loglevel error -y -i "$src" -vf scale=-2:480 -c:v libx264 -crf 28 -preset slow -c:a aac -b:a 64k "$out" ;;
  esac
  new=$(stat -c%s "$out"); old=$(stat -c%s "$src")
  if [ "$new" -ge "$old" ]; then
    echo "skip (not smaller)  $name  $((old/1024))KB"
    total_before=$((total_before+old)); total_after=$((total_after+old)); continue
  fi
  curl -sf -X POST "$SUPABASE_URL/storage/v1/object/$BUCKET/$name" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "x-upsert: true" -H "Content-Type: $(file -b --mime-type "$out")" \
    -H "cache-control: max-age=604800" --data-binary "@$out" > /dev/null
  echo "compressed  $name  $((old/1024))KB -> $((new/1024))KB"
  total_before=$((total_before+old)); total_after=$((total_after+new))
done < "$WORK/list.txt"

echo "----"
echo "إجمالي قبل: $((total_before/1024))KB — بعد: $((total_after/1024))KB — توفير $(( (total_before-total_after)/1024 ))KB"
[ "$APPLY" = "0" ] && echo "(خطة بس — مفيش أي تنزيل ولا رفع. شغّله بـ --apply بعد تجديد الدورة.)"
exit 0
