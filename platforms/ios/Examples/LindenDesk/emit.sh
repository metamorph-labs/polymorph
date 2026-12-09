#!/bin/sh
# Writes every emitted screen of Linden Desk from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/LindenDesk
for spec in "$here"/Screens/*.json; do
  name=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).name)' "$spec")
  pnpm -s emit "$spec" "$here/Sources/LindenDeskKit/Screens/$name.swift"
done
