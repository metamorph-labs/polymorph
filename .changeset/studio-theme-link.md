---
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

An agent can hand a designer a theme as a link that opens it in Studio, polymorph's design tool.

- The MCP tool `open_in_studio` takes a `propose_theme` answer as `proposal`, or `system` and
  `palette`, each a shipped one by name or a document, and answers with
  `https://polymorph.dev/studio#open=v1.theme.<payload>`. The theme engine admits the pair first.
  The theme is in the link's fragment, which a browser never sends to the site. An unlawful pair, a
  name the catalogue lacks and a payload over 32 KB are refused. A palette's more-contrast partner
  is left out, with a note, because Studio opens a linked palette without it.
- `polymorph theme link <system> [<palette>]` prints the same link, each argument a shipped name or
  the path of a JSON document, and `--proposal <file>` takes what `theme propose --json` printed.
  `--json` prints the tool's answer.
- The `polymorph-theme` skill says how to hand a theme to a designer. Run `polymorph agents` to
  update a project's copy.
