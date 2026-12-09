#!/bin/sh
# Writes every emitted screen of Plumbline from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Plumbline
emit() {
  pnpm -s emit "$here/Screens/$1.json" "$here/Sources/PlumblineApp/Screens/$2.swift"
}
emit sign-in SignInView
emit overview OverviewView
emit forecast ForecastView
emit accounts AccountsView
emit settings SettingsView
emit search SearchView
