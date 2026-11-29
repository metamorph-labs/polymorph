---
'@polymorph/spec': patch
---

`pnpm emit:examples --check` holds every example app's emitted screens, found by a convention
instead of a list: an example under `platforms/<platform>/Examples/`, `platforms/<platform>/examples/`
or `apps/` keeps its specs in `Screens/` or `screens/`, and each spec's file is the one in the
example whose emitter header declares its screen. The three demo apps' screens are held with no
change to them.
