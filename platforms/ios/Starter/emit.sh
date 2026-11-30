#!/bin/sh
# Writes the Home page's view from its spec. The view is never edited by hand:
# change Screens/home.json and run this again.
set -e
cd "$(dirname "$0")"
npx -y @metamorph-labs/polymorph@latest emit Screens/home.json Sources/StarterKit/HomeView.swift
