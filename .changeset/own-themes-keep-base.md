---
'@polymorph/tools': patch
'@polymorph/cli': patch
---

`polymorph update` keeps the base stylesheet in an install whose only themes are the project's own.
Before, an install that dropped the shipped system and palette from `polymorph.json` lost
`base.css`, and its theme module no longer imported it. The setup and theme skills now name the
Next.js route under the packages route, read the mode with `useMode` in React, carry an old stored
choice of mode into `pm-mode`, and give a title weight as a font weight such as 600.
