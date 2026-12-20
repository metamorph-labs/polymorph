---
'@polymorph/react': patch
---

`ScreenView` and `useScreen` take `blocks`, `assets` and `state` for a screen a design project
wrote, and pass them to the run-time walk. `decorate` is handed each node with its element's
lasting `id`, which a design tool maps its selection to.
