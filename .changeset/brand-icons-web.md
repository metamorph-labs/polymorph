---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
'@polymorph/rules': patch
'@polymorph/cli': patch
'@polymorph/registry': patch
'@polymorph/tools': patch
---

An app brings its own icons on every web renderer without editing Polymorph. An icon declaration
(`{ "roles": { "delete": "icons/trash.svg" }, "icons": { "damson": "icons/damson.svg" } }`)
redraws house roles and adds names of the brand's own. The Vite plugin compiles it with
`polymorphTheme({ icons: 'design/icons.json' })` and writes `icons.d.ts`, which makes each own name
an `IconRole`. `polymorph icons <declaration> --out <file>` writes the same registration for an app
without the plugin, or for a page with no build, whose `polymorph.js` now exports `defineIcons`.
The compiler refuses a drawing off the 24 grid, painted with a colour, transformed, styled or
scripted, and names the file and the fix. New: `defineIcons`, `brandIcon`, `subscribeIcons`,
`BrandIcons`, `IconDrawing`, `HouseIconRole` (`@polymorph/engine`), `resetIcons`
(`@polymorph/engine/testing`) and `@polymorph/engine/icons`. `polymorph/no-external-icons` names the
brand icon set as the answer for a meaning with no role, and allows `virtual:polymorph/*`. The
system card and the theme skill say that a brand's icons are declared. An app that declares nothing
draws what it drew before.
