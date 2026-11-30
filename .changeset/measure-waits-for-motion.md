---
'@polymorph/engine': patch
'@polymorph/tools': patch
---

`measureLayout` (`@polymorph/engine/testing`, and the measure `render_screen` answers with) waits
for the page's motion to end before it measures: every running animation that ends, up to three
seconds. A page that is still fading in as it arrives is measured as it will stay, so its controls'
focus marks are no longer reported as unseen. A loop, such as a spinner, is not waited for. A test
that waited for the fade itself before calling the measure can drop that wait.
