#!/bin/sh
# Writes every emitted screen of Brindle from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Brindle
emit() {
  pnpm -s emit "$here/Screens/$1.json" "$here/Sources/BrindleApp/Screens/$2.swift"
}
emit sign-in SignInView
emit home HomeView
emit spaces SpacesView
emit changes ChangesView
emit people PeopleView
emit templates TemplatesView
emit more MoreView
emit settings SettingsView
emit new-page NewPageView
