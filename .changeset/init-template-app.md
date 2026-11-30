---
'@polymorph/cli': minor
'@polymorph/tools': minor
---

`polymorph init <dir> --template app` writes a starter in place of the welcome screen, for React:
an AppShell whose two destinations are a rail at frame widths and a bar along a phone's foot, a
ListPage of four rows and a SettingsPage with the ModeSwitch, the app's own router (the History
API, a few lines) given once to `PageTransitions`, and a test that measures each page with
`measureLayout` at 375px and 1280px in Vitest's browser mode. The manifest adds a `test` script
and `vitest`, `@vitest/browser-playwright` and `playwright` as dev dependencies, and nothing the app
runs with. `--template` with a `--framework` other than React is refused, and an unknown template
name is refused with the names there are. Without `--template`, `init` writes what it wrote before.
The setup skill names the starter, and the screen skill says where a new page goes in one.
