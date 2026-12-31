#!/usr/bin/env bash
# bash carousel/build.sh -> xray-linkedin-carousel.pdf (page list lives in carousel/pages.json)
#                        -> xray-5-questions.pdf, the A4 page to send back (its text lives in carousel/sheet.json)
set -euo pipefail
cd "$(dirname "$0")/.."
export LOOK=bright PAGE=1
python3 build_text.py fonts/BalooBhaijaan2.ttf text.json
node render.js stills stills/pages 2160 16 45,136,207,330 & a=$!
node render.js stills stills/pages 2160 16 512,585,655,862 & b=$!
wait $a; wait $b
node carousel/build.js stills/pages xray-linkedin-carousel.pdf
SHEET=1 node render.js stills stills/sheet 2480 16 512
node carousel/sheet.js stills/sheet/f0512.jpg xray-5-questions.pdf
