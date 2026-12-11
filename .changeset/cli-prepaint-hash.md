---
'@polymorph/cli': patch
'@polymorph/tools': patch
---

The pre-paint module `polymorph add`, `init` and `update` write (`themes/prepaint`) also exports
`PREPAINT_HASH`, the hash source (`'sha256-…'`) of `PREPAINT_SCRIPT`. A page whose Content
Security Policy allows no inline script lists it in `script-src`. `polymorph update` rewrites the
two together, so the hash follows a change of a system's default mode or of the release.
