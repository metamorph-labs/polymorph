---
'@polymorph/tools': patch
---

`polymorph emit` and the MCP server's `emit_screen` lower a screen spec with a design project's
additions before they write it: the doc comment names the pairing, and a web screen with states
exports each state's data beside the component. A spec that places a block or an asset is
refused at its place, as the tools hold no design project's blocks or assets. The screen skill's spec reference says what a
design project adds and that an agent keeps those fields and adds none.
