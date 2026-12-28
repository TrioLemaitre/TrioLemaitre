#!/bin/bash
# varianten.sh: aus media/video/hero-licht.mp4 die kleineren Fassungen für die Startseite (rendern.sh licht ruft es auf)
# hoch = Hochformat fürs Handy, klein = für langsames Netz. Welche geladen wird, entscheidet init_hero_video in index.html.
set -e
P=$(cd "$(dirname "$0")/../.." && pwd); V=$P/media/video
# 780 = 65 % von (1920-720): derselbe Ausschnitt wie object-position 65% in home.css
HOCH="crop=720:1080:780:0"
fassung() { ffmpeg -v error -y -i "$V/hero-licht.mp4" -vf "$2" -an -c:v libx264 -crf "$3" -preset slow -pix_fmt yuv420p -movflags +faststart "$V/$1.mp4"; }
fassung hero-licht-klein "scale=960:540" 29
fassung hero-licht-hoch "$HOCH,scale=480:720" 27
fassung hero-licht-hoch-klein "$HOCH,scale=320:480" 29
ffmpeg -v error -y -i "$V/hero-licht.mp4" -frames:v 1 -vf "$HOCH" -c:v libwebp -quality 80 "$P/media/image/hero-licht-hoch.webp"
