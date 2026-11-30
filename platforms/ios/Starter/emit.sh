#!/bin/sh
# Writes the Home page's view from its spec, with the Polymorph command line at the release
# Package.swift names, or the latest where it names Polymorph by path. The view is never edited
# by hand: change Screens/home.json and run this again.
set -eu
cd "$(dirname "$0")"
release=$(sed -n 's/.*metamorph-labs\/polymorph", from: "\([^"]*\)".*/\1/p' Package.swift)
npx -y "@metamorph-labs/polymorph@${release:-latest}" emit Screens/home.json Sources/StarterKit/HomeView.swift
