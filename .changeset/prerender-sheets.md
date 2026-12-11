---
'@polymorph/elements-ui': patch
'@polymorph/tools': patch
'@polymorph/cli': patch
---

A prerendered page that links `polymorph-base.css` paints its members styled before
`polymorph.js` runs. `polymorph prerender` and `prerender()` write, after the base link, a
`<link rel="stylesheet" data-polymorph="sheet">` for each stylesheet the page's prerendered members
need, at an address beside the base link's, and a second run replaces them. A page that links
`polymorph.css` gets none, and the warning is now for a page that links neither. A fragment gets no
link: its report holds a `sheets` entry naming the stylesheets the page that holds it links. The
no-build files gain `sheets.json`, each tag's stylesheets in the order they apply, and a chunk no
longer fetches a stylesheet the page already links.
