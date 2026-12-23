#!/usr/bin/env bash
# Gera os vídeos de teste do UC-VID-002 (precisa de ffmpeg com libx264, libx265 e aac).
# Uso: ./make-samples.sh [pasta]   (por omissão: ./samples)
set -euo pipefail
OUT="${1:-$(dirname "$0")/samples}"
mkdir -p "$OUT"
FF="ffmpeg -hide_banner -loglevel error -y"
SRC="-f lavfi -i testsrc2=size=640x360:rate=25"
AUD="-f lavfi -i sine=frequency=440:sample_rate=44100"

# válidos
$FF $SRC $AUD -t 3 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "$OUT/ok_h264_aac.mp4"
$FF $SRC $AUD -t 3 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "$OUT/ok_h264_aac.mov"
$FF $SRC -t 3 -c:v libx264 -pix_fmt yuv420p "$OUT/ok_sem_audio.mp4"
$FF -f lavfi -i testsrc2=size=1080x1920:rate=25 -t 1 -c:v libx264 -pix_fmt yuv420p -preset ultrafast "$OUT/ok_vertical_1080x1920.mp4"
$FF $SRC $AUD -t 12 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "$OUT/ok_12s.mp4"

# inválidos
$FF $SRC -t 2 -c:v libx265 -pix_fmt yuv420p -x265-params log-level=none "$OUT/bad_h265.mp4"
$FF $SRC $AUD -t 2 -c:v libx264 -pix_fmt yuv420p -c:a libmp3lame -shortest "$OUT/bad_mp3_audio.mp4" 2>/dev/null \
  || $FF $SRC $AUD -t 2 -c:v libx264 -pix_fmt yuv420p -c:a ac3 -shortest "$OUT/bad_mp3_audio.mp4"
$FF -f lavfi -i testsrc2=size=2560x1440:rate=25 -t 1 -c:v libx264 -pix_fmt yuv420p -preset ultrafast "$OUT/bad_2560x1440.mp4"
$FF $SRC -t 2 -c:v mpeg4 "$OUT/bad_container.avi"
head -c 200000 /dev/urandom > "$OUT/bad_random.mp4"
# MP4 cortado a meio (índice no fim do ficheiro, que fica em falta)
head -c $(( $(stat -c %s "$OUT/ok_12s.mp4") / 2 )) "$OUT/ok_12s.mp4" > "$OUT/bad_truncated.mp4"

ls -la "$OUT"
