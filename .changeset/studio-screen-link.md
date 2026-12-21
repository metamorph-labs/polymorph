---
'@polymorph/project': patch
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

An agent can hand a designer one screen as a link that opens it in Studio, in the theme it is
drawn in.

- The MCP tool `open_in_studio` takes `screen`: a screen spec, its JSON text, or its file's path.
  A screen of a design project brings the blocks it places and, when no pair is named, the
  pairing it wears there. Another spec names its blocks in `blocks` and wears the pair named, or
  the project's own. The answer is `https://polymorph.dev/studio#open=v1.screen.<payload>`, with
  `screen` and `blocks` beside the pair. The tool reads the screen back as Studio reads it before
  it answers, and refuses a screen Studio would refuse, one that names an image or an icon, an
  unlawful pair and a link over 32 KB.
- `polymorph screen link <spec.json>` prints the same link. `--system` and `--palette` name the
  pair as `render` takes them, `--proposal <file>` takes what `theme propose --json` printed, and
  `--blocks <file>` names the blocks of a spec outside a design project.
- A screen's link payload may carry `theme`, the system and palette the screen wears
  (`encodeLink`, `decodeLink`).
- The `polymorph-screen` skill says how to hand a screen to a designer. Run `polymorph agents` to
  update a project's copy.
