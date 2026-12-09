---
'@polymorph/rules': patch
---

`@polymorph/rules/moved` reads the moved list of an app that moves to polymorph a screen at a
time: `moved` in the `polymorph.json` at the project's root, the moved files as paths or globs
from the root. `movedFiles(dir)` returns the list, or `null` when there is none; `movedGlobs(dir)`
the globs that match the moved files; and `notMoved(dir)` the `ignores` that keep an ESLint block
to them, empty when there is no list. The lint fragments the tools write import it, so a fragment
written by this release needs `@polymorph/rules` at this release or later.
