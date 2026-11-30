#!/bin/sh
# Writes the emitted screen from its spec, with the Polymorph command line at the release
# app/build.gradle.kts builds against. Run it after changing Screens/home.json; the screen is
# never edited by hand. In the Polymorph repository, `pnpm emit:examples` writes it instead.
set -eu
cd "$(dirname "$0")"
release=$(sed -n 's/.*val polymorph = "v\(.*\)".*/\1/p' app/build.gradle.kts)
npx -y "@metamorph-labs/polymorph@$release" emit Screens/home.json app/src/main/kotlin/dev/polymorph/starter/HomeScreen.kt
