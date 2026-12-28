#!/bin/bash
# rendern.sh glas  -> media/video/hero-glas.mp4 (Blendlicht + gesprungene Scheibe)
# rendern.sh licht -> media/video/hero-licht.mp4 (nur Blendlicht)
# Braucht ffmpeg und Python mit Pillow. Zwischendateien liegen in einem Temp-Ordner.
# Die Teile bewusst nacheinander: parallel reichen 8 GB RAM nicht.
set -e
art=$1; [ "$art" = glas ] || [ "$art" = licht ] || { echo "Aufruf: rendern.sh glas|licht"; exit 1; }
hier=$(cd "$(dirname "$0")" && pwd); P=$(cd "$hier/../.." && pwd); tmp=$(mktemp -d); cd "$tmp"
python3 "$hier/glas.py"
if [ "$art" = licht ]; then   # neutrale Masken: keine Risse, kein Versatz, keine Spiegelung
  export SPIEGELUNG=0
  for m in vx=128 vy=128 gx=128 gy=128 riss=0 ton=0 dunkel=255; do
    python3 -c "from PIL import Image; Image.new('RGB',(1920,1080),(${m#*=},)*3).save('${m%=*}.png')"
  done
fi
# Loop: Sekunde 0,5-10, die letzte halbe Sekunde blendet in 0-0,5 über
ffmpeg -v error -y -i "$P/media/video/army-of-me.mp4" -filter_complex "[0:v]split[a][b];[a]trim=start_frame=12:end_frame=240,setpts=N*1001/24000/TB,settb=1001/24000,fps=24000/1001[m];[b]trim=start_frame=0:end_frame=12,setpts=N*1001/24000/TB,settb=1001/24000,fps=24000/1001[v];[m][v]xfade=duration=0.5005:offset=9.009" -an -c:v libx264 -qp 0 -preset ultrafast quelle.mp4
for k in 0 1 2 3; do
  bash "$hier/look.sh" teil$k.mp4 -ss "$(python3 -c "print(max(0,$k*57-.5)*1001/24000)")" -i quelle.mp4 -- -frames:v 57 -c:v libx264 -qp 8 -preset ultrafast -threads 2
  echo "file teil$k.mp4" >> liste.txt
done
ffmpeg -v error -y -f concat -i liste.txt -an -c:v libx264 -crf 25 -preset slow -threads 4 -pix_fmt yuv420p -movflags +faststart "$P/media/video/hero-$art.mp4"
ffmpeg -v error -y -i "$P/media/video/hero-$art.mp4" -frames:v 1 -c:v libwebp -quality 80 "$P/media/image/hero-$art.webp"
[ "$art" != licht ] || bash "$hier/varianten.sh"
