#!/bin/sh
# Writes every emitted screen of Outbound from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Outbound
emit() {
  pnpm -s emit "$here/Screens/$1.json" "$here/Sources/OutboundExample/Screens/$2.swift"
}
emit settings SettingsView
emit sign-in-phone SignInPhoneView
emit sign-in-code SignInCodeView
emit trips TripsView
emit book-dates BookDatesView
emit book-room BookRoomView
emit book-details BookDetailsView
