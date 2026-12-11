---
'@polymorph/spec': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

A spec `validate` accepts is one `emit_screen` writes. `validate` with `spec` and `render_screen`
now emit the screen for the framework, or for its native platform, and read it with the red rules,
so a rule that reads the file as a whole, such as one opener on a page, refuses the spec there and
not only at `emit`. Each report is given at the element of the spec it is about, or at its prop,
and `emit_screen` returns the same placed `faults` when it refuses. `pnpm emit` prints the spec path
beside the emitted file's line. `@polymorph/spec` exports the check as `checkSpec`.
