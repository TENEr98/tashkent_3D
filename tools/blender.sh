#!/bin/sh
# tools/blender.sh tools/blender/onix.py -- frontend/public/models [arguments]
# Blender without a window: in turn with the other heavy programs, two threads, stopped above 1.5 GB (MB=2500 allows more).
BLENDER=${BLENDER:-$(command -v blender || echo /Applications/Blender.app/Contents/MacOS/Blender)}
script=$1
shift
exec node "$(dirname "$0")/queue.mjs" --mb "${MB:-1500}" --minutes "${MINUTES:-20}" -- "$BLENDER" --background --factory-startup -t 2 --python-exit-code 1 --python "$script" "$@"
