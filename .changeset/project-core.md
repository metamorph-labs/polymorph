---
'@polymorph/project': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

A new package, `@polymorph/project` (`@metamorph-labs/polymorph-project`), holds the core of a
design project: `PROJECT_FORMAT`, the identifier a project's manifest carries, and the theme
proposer, `proposeTheme(catalogue, { intent, pins, name, basedOn })` on the `./propose` subpath.
The proposer takes the house systems and palettes as an argument (the registry's `theme` field)
and reads no file, so it runs in a page, a worker and a server alike.

`propose_theme` and `polymorph theme propose` call it and answer as before. Each answer also
carries `words`: every piece of the intent in the order written, with where it stands and what
the proposal made of it (`read`, `unread`, `unknown`, `ignored`, or `name` for the product's
name), so a person sees which words it used and which it did not understand.
