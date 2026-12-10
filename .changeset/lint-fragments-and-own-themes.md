---
'@polymorph/tools': patch
'@polymorph/cli': patch
'@polymorph/mcp': patch
---

The lint fragments `add` and `init` write are `polymorph.eslint.mjs` and
`polymorph.stylelint.mjs`, and each names its default export. In an app whose `package.json` sets
no `"type"`, such as a Next.js app, Node no longer prints MODULE_TYPELESS_PACKAGE_JSON on every
lint, and `eslint-config-next` no longer warns `import/no-anonymous-default-export` on them. An
app with no ESLint or Stylelint config gets `eslint.config.mjs` and `stylelint.config.mjs`. `add`
and `update` relink a config that imports `./polymorph.eslint.js` or extends
`./polymorph.stylelint.js` to the `.mjs` file and delete the `.js` fragment where it is as
installed; one the app has edited is kept and reported. An app that copied the fragments by hand
copies the `.mjs` files and changes the two names in its configs.

The theme skill and `docs/theming.md` say how a vendoring app makes its own theme the only one:
`update` puts back every shipped system and palette `polymorph.json` lists, so the app deletes
the shipped names from `systems` and `palettes` there and runs `update`, which deletes their
documents as installed and compiles the theme without them.

`polymorph add` links its ESLint rules into a config that exports a variable, the shape
create-next-app writes (`const eslintConfig = defineConfig([…]); export default eslintConfig`),
instead of stopping with the lines to paste.
