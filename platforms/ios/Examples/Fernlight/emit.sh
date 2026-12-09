#!/bin/sh
# Writes every emitted screen of Fernlight from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Fernlight
emit() {
  pnpm -s emit "$here/Screens/$1.json" "$here/Sources/FernlightApp/Screens/$2.swift"
}
emit sign-in SignInView
emit albums AlbumsView
emit episodes EpisodesView
emit new-episode NewEpisodeView
emit settings SettingsView
