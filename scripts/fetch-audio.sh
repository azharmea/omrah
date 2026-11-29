#!/usr/bin/env bash
# everyayah.com থেকে মিশারি আলাফাসির আয়াত-অডিও নামায় (GitHub Actions-এ চলে)।
# ব্যবহার: scripts/fetch-audio.sh <তালিকা-ফাইল> <গন্তব্য-ফোল্ডার>
set -euo pipefail
LIST="$1"; DEST="$2"; BASE="https://everyayah.com/data/Alafasy_128kbps"
mkdir -p "$DEST"
while read -r id; do
  [ -z "$id" ] && continue
  f="$DEST/$id.mp3"
  [ -s "$f" ] && continue
  curl -fsSL --retry 3 -o "$f" "$BASE/$id.mp3" || { echo "ব্যর্থ: $id"; rm -f "$f"; }
done < "$LIST"
echo "মোট ফাইল: $(ls "$DEST" | wc -l)"
