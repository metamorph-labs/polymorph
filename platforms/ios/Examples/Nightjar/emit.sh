#!/bin/sh
# Writes every emitted screen of Nightjar from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand. Name specs to write only those: `emit.sh overview`.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Nightjar
view() {
  echo "$1" | awk -F- '{ for (i = 1; i <= NF; i++) printf "%s", toupper(substr($i, 1, 1)) substr($i, 2) } END { print "View" }'
}
specs="$*"
[ -z "$specs" ] && specs=$(ls "$here/Screens" | sed 's/\.json$//')
for spec in $specs; do
  pnpm -s emit "$here/Screens/$spec.json" "$here/Sources/NightjarKit/Screens/$(view "$spec").swift"
done
