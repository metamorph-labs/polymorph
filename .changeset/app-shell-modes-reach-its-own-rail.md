---
'@polymorph/recipes': patch
---

AppShell's navigation modes (on top, collapsed, the drawer and the bar) lay out only the shell's
own rail. Before, a NavItem or NavGroup in the page under a shell with `navigation="top"` was
drawn as a row item, and a shell drawn inside another shell's page, such as a preview, took the
outer shell's mode. Now both keep their own layout.
