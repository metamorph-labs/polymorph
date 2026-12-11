---
'@polymorph/engine': patch
'@polymorph/screen': patch
'@polymorph/registry': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

One rule decides which addresses content may hold, and the engine exports it as
`contentAddress(raw)`, with `CONTENT_ADDRESS_SCHEMES`. An address is `http`, `https`, `mailto`
or `tel`, or a path inside the app (`/x`, `./x`, `../x`, `?x`, `#x`), read after the spaces at its
ends are stripped; anything else is refused. Markdown's links and pictures, a stored document's
links (`richTextHref`) and a run-time screen's addresses now follow it, so some inputs answer
differently:

- Markdown refuses a bare name (`page.html`) and `//host/x`, which a browser reads as another
  host, and now allows `tel:`.
- A stored document's link that holds a control character anywhere (`java\tscript:`, a newline
  at its end) is refused rather than cleaned.
- A run-time screen refuses an empty address, a bare name, `//host/x`, `/\host/x` and an address
  that starts with a no-break space. The run-time card and the run-time skill say which paths
  pass.
