#!/bin/sh
# Makes src/js/02t1-poster-art.js again: sh tools/poster-art/build.sh [work folder]. Needs node with playwright, python3 and potrace.
#   studio.js   loads the three characters, dresses them and draws them with a hard light in flat inks
#   figures.js  the poses, clothes and inks: change these for new pictures
#   ads.js, gonzo.js   the same for the advertising and the gonzo banks
#   words.py    outlines for the characters in POSTER_WORDS
# The characters are AvatarSample_A, B and C by VRoid Project (pixiv). Their licence allows everyone to use, change, sell and pass them
# on, with no credit needed: https://hub.vroid.com/license (the terms are also written inside each file).
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WORK=${1:-$(mktemp -d)}; mkdir -p "$WORK"; cd "$WORK"
[ -d node_modules ] || { npm init -y >/dev/null; npm install --no-audit --no-fund three@0.180.0 @pixiv/three-vrm@3.7.0 esbuild @v-idol/vidol-agent-sample-a@1.0.0 @v-idol/vidol-agent-sample-b @v-idol/vidol-agent-sample-c @fontsource/dela-gothic-one @fontsource/black-han-sans @fontsource/zcool-qingke-huangyou; }
[ -d py ] || { python3 -m venv py; py/bin/pip -q install fonttools brotli numpy pillow scipy; }
cp "$HERE/studio.js" studio.js; npx esbuild studio.js --bundle --outfile=studio.bundle.js --log-level=error
cp "$HERE/render.js" render.js; cp "$HERE/figures.js" "$HERE/ads.js" "$HERE/gonzo.js" .; node render.js
py/bin/python "$HERE/trace.py"; py/bin/python "$HERE/words.py"; py/bin/python "$HERE/write.py"
echo "pictures: $WORK/sheet.jpg"
