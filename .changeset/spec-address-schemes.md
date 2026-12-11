---
'@polymorph/spec': patch
'@polymorph/mcp': patch
'@polymorph/tools': patch
---

A screen spec that writes an address whose scheme runs code or shows content the application did
not write is refused when it is checked: `validate`, `emit` and `render` no longer accept
`"href": "javascript:…"`, `data:`, `blob:`, `vbscript:` or any other scheme than `http:`,
`https:`, `mailto:` and `tel:` in a link's target, a picture's or a recording's `src`, a poster or
an avatar, nor an address that holds a control character. The fault names the prop and the lawful
forms. Paths and bare names are left to the application, as before; the check of a screen drawn
at run time (`@polymorph/screen`) keeps its stricter rule.
