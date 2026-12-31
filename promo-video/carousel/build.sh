#!/usr/bin/env bash
# bash carousel/build.sh -> xray-linkedin-carousel.pdf (page list lives in carousel/pages.json)
set -euo pipefail
cd "$(dirname "$0")/.."
export LOOK=bright PAGE=1
python3 build_text.py fonts/BalooBhaijaan2.ttf text.json
python3 build_person.py person.json
node render.js stills stills/pages 2160 16 45,136,207,330 & a=$!
node render.js stills stills/pages 2160 16 512,585,655,862 & b=$!
wait $a; wait $b
node carousel/build.js stills/pages xray-linkedin-carousel.pdf
