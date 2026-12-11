---
'@polymorph/engine': patch
'@polymorph/rules': patch
'@polymorph/recipes': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/solid-ui': patch
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
'@polymorph/screen': patch
'@polymorph/tools': patch
---

Each package's page on npmjs.com now opens with the name it is published under, the
`npm install` line with the `@polymorph/` alias the docs' imports use, a short example, the
framework version it needs, and links to https://polymorph.dev and `docs/consuming.md`. What is
about building and testing the package in the repository follows, under a heading that says so.
Every package names https://polymorph.dev as its homepage. `@polymorph/react-ui`'s description
says it ships compiled JavaScript, and `@polymorph/elements-ui`'s README says jsDelivr and unpkg
serve its no-build files at each release. Nothing in the packages' code changed.
