#!/usr/bin/env bash
# text meshes -> score -> 450 frames (4 workers, resumable) -> MP4
set -euo pipefail
cd "$(dirname "$0")"
python3 build_text.py fonts/BalooBhaijaan2.ttf text.json
python3 audio.py music.wav
pids=(); for k in 0 1 2 3; do node render.js range frames 1080 $k 450 4 & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
ffmpeg -y -framerate 30 -i frames/f%04d.jpg -i music.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -preset slow -crf 17 -c:a aac -b:a 192k -t 15 -movflags +faststart career-doctor-promo.mp4
