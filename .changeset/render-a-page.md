---
'@polymorph/tools': patch
---

`polymorph render --url http://localhost:5173/<path>` draws a page the project's dev server
serves, at a phone and a desktop width, light and dark, and lists the layout faults measured in
each beside the pictures, which go to `polymorph-render/<host>-<port>-<path>/`. The MCP tool
`render_screen` takes the same address as `url`, in place of `spec`. Only an address on this
machine is drawn (`localhost`, `127.0.0.1`, `[::1]`, a name under `.localhost`); the command line
lets another host through with `--any-host`, and the MCP tool refuses one. A page that sends
the window to another host, by a redirect or a script, is stopped there and not drawn. The page is drawn once
its `load` event, the network falling quiet (up to 10 seconds), its fonts and two frames have
passed, with `data-mode` set on `<html>` for each mode where the page has it.

`render` and `render_screen` no longer need a system: left out, the screen is drawn in the
project's own pairing, the first system and its palette in the Vite config's `polymorphTheme`
call, or else the shipped pair `polymorph.json` records, and the answer's notes say which file
named it.
