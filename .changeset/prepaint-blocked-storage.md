---
'@polymorph/engine': patch
'@polymorph/elements-ui': patch
'@polymorph/theme': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

The pre-paint script applies the device's scheme, and the worn system's default mode, where the
browser blocks storage. It used to read storage and the device's scheme inside one `try`, so a
browser that throws on `localStorage` (all cookies blocked, some private modes, a sandboxed
frame) set no mode, and a reader with a dark device saw a light first paint. Each read of storage
now has its own `try` and reads as nothing stored. `PREPAINT_SCRIPT`, `prepaintScript` and the
elements' `prepaint.js` all change. An app that inlines a copy written by `polymorph add` or
`polymorph init` (`prepaint.ts`, or the script in `index.html`) gets the new one from
`polymorph update`.
