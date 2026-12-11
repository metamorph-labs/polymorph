---
'@polymorph/angular-ui': patch
'@polymorph/angular': patch
'@polymorph/elements-ui': patch
'@polymorph/elements': patch
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/react': patch
'@polymorph/rules': patch
'@polymorph/screen': patch
'@polymorph/solid-ui': patch
'@polymorph/solid': patch
'@polymorph/svelte-ui': patch
'@polymorph/svelte': patch
'@polymorph/vue-ui': patch
'@polymorph/vue': patch
---

Each package's manifest names its type declarations in a top-level `types` field as well as in
`exports`, so a registry's page and a tool that reads only that field report the types the package
ships.
