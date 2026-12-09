#!/bin/sh
# Writes every emitted screen of Cairn from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Cairn
emit() {
  pnpm -s emit "$here/Screens/$1.json" "$here/Sources/CairnApp/Screens/$2.swift"
}
emit sign-in SignInView
emit my-work MyWorkView
emit issues IssuesView
emit settings SettingsView
emit inbox InboxView
emit projects ProjectsView
emit cycles CyclesView
emit new-issue NewIssueView
emit team TeamView
