#!/bin/sh
# Writes every emitted screen of Sorrel from its spec in `Screens/`. Run it
# from anywhere in a checkout that has its dependencies installed; it stops at
# the first spec the emitter refuses. The emitted files are checked in, and
# never edited by hand.
set -e
cd "$(dirname "$0")/../../../.."
here=platforms/ios/Examples/Sorrel
emit() {
  pnpm -s emit "$here/Screens/$1.json" "$here/Sources/SorrelKit/Screens/$2.swift"
}
emit sign-in SignInView
emit mailboxes MailboxesView
emit settings SettingsView
emit compose ComposeView
emit search SearchView
emit contacts ContactsView
emit contact-form ContactFormView
emit contact ContactView
emit replies RepliesView
emit labels LabelsView
emit filters FiltersView
