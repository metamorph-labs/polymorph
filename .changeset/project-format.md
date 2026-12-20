---
'@polymorph/project': patch
---

`@polymorph/project` reads, checks and writes a design project in the format
`polymorph-project/1`: a folder of plain JSON files (`project.json`, `systems/`, `palettes/`,
`screens/`, `blocks/`, `assets/`, `canvas.json`, `comments.json`).

- `checkProject(input, registry)` returns the project, or faults that each name a file, a path in
  it and the element's id. It checks the manifest, each system and palette with the theme's own
  schema, each screen with the screen spec's validator and the fields a project adds (ids, the
  pairing, states, `$block` placements, `$asset` references), the canvas and the comments, and
  that every id is unique and every reference resolves. A comment whose element is gone is kept
  and listed as lost.
- `toFiles(project)` writes the folder's files byte for byte the same on every run and for any
  order of the input's keys; `fromFiles(files, registry, { previous })` reads them back, gives a
  screen edited outside the tool the ids it had (`matchIds`), and upgrades an older format first.
- `bundle(files)` and `unbundle(text)` hold a project in one `.polymorph` file.
- `sanitiseSvg(text)` keeps only drawing from an SVG, and `LIMITS` names the size limits.
- `encodeLink(payload)` and `decodeLink(text, registry)` carry one theme or one screen in a link.
- The package ships JSON Schemas for the project's documents in `schema/`.
