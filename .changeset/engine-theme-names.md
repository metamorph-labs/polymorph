---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
---

`@polymorph/engine` re-exports the theme engine by name instead of whole, and every name it
exported before is still exported. The theme engine's own workings, such as `MAX_NUDGE`,
`SWIFT_GENERATOR`, `generateRamp` and the schemas of a document's parts, are now marked
`@deprecated`, so an editor strikes them through: they were public only because the whole theme
package was re-exported, and a later major release removes them. A name the theme engine adds is
no longer public by accident. Each foundation re-exports the engine whole, so the same names are
marked there. Code that uses one of the deprecated names keeps working; move to the documented
functions (`admitTheme`, `resolveTheme`, `emitThemeCSS`, `emitTokenDocument`) where you can.
