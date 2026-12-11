---
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
'@polymorph/tools': patch
'@polymorph/registry': patch
'@polymorph/cli': patch
---

`polymorph prerender <page.html...> [--out <dir> | --write]` renders each `poly-*` element of a
page into the page, so it reads at its final layout before `polymorph.js` runs, and
`prerender(html, options)` from `@metamorph-labs/polymorph/prerender` does the same for a server
that writes each response. When the script arrives, each element renders from the children the
page wrote and replaces the server's markup in the same task, with no layout shift. A prerendered
page prerenders to itself. The verb reports each element it leaves as written (a closed overlay at
the page's top level, `<poly-screen>`) and exits 1 only on a fault: a tag no element defines or an
attribute its prop cannot read. It warns when `<head>` links no `polymorph.css` or no theme sheet,
or runs no pre-paint script, and inlines no CSS.
