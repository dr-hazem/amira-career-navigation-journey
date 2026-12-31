#!/usr/bin/env bash
# bash build.sh          -> colour version (15 s)
# bash build.sh xray     -> X-ray version (21.3 s)
# bash build.sh bright   -> gold / navy / baby-blue version (28.8 s), X-ray only inside the film
# bash build.sh short    -> the first story in those colours, with what the X-ray reveals, ending on the channel (22.5 s)
# text meshes -> score -> frames (4 workers, resumable) -> MP4
set -euo pipefail
cd "$(dirname "$0")"
LOOK="${1:-colour}"; export LOOK
if [ "$LOOK" = xray ]; then N=638; OUT=xray-promo.mp4; elif [ "$LOOK" = short ]; then N=675; OUT=xray-short-promo.mp4; elif [ "$LOOK" = bright ]; then N=863; OUT=xray-bright-promo.mp4; else N=450; OUT=career-doctor-promo.mp4; fi
python3 build_text.py fonts/BalooBhaijaan2.ttf text.json
python3 audio.py "music-$LOOK.wav" "$LOOK"
AF="loudnorm=I=-14:TP=-2:LRA=11"
# loudnorm evens out quiet and loud passages; the short score is built on that climb, so it gets a fixed gain and a limiter
if [ "$LOOK" = short ]; then AF="volume=0.4dB,alimiter=limit=.8:attack=2:release=60:level=0"; fi
pids=(); for k in 0 1 2 3; do node render.js range "frames-$LOOK" 1080 $k $N 4 & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
ffmpeg -y -framerate 30 -i "frames-$LOOK/f%04d.jpg" -i "music-$LOOK.wav" -af "$AF" -ar 48000 \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -preset slow -crf 20 -c:a aac -b:a 192k -frames:v $N -movflags +faststart "$OUT"
