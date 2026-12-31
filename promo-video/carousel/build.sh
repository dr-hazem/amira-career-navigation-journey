#!/usr/bin/env bash
# bash carousel/build.sh -> xray-linkedin-carousel.pdf (copy lives in carousel/pages.json)
set -euo pipefail
cd "$(dirname "$0")/.."
export LOOK=bright PAGE=1
python3 build_text.py fonts/BalooBhaijaan2.ttf text.json
node render.js stills stills/pages 2160 16 45,136,207,330,500,585,655,862
ASK=1 node render.js stills stills/pages/ask 2160 16 500
node carousel/build.js stills/pages xray-linkedin-carousel.pdf
