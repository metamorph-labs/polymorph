---
'@polymorph/elements-ui': patch
---

Bound the no-build loader's first-render code and stylesheet discovery to six request rounds.

What `polymorph.js` imports statically from other packages is one chunk beside it, so a page with no
build makes fewer requests before it draws anything.
