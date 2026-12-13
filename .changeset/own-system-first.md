---
'@polymorph/engine': patch
'@polymorph/rules': patch
'@polymorph/recipes': patch
'@polymorph/screen': patch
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
'@polymorph/tools': patch
'@polymorph/cli': patch
'@polymorph/mcp': patch
'@polymorph/registry': patch
---

A product's own system and palette come first, before the first screen:

- `polymorph init <dir> --brief "<words>"` writes a system and a palette of the product's own,
  proposed from the brief, to `src/theme/<name>.system.json` and `.palette.json`, names them in
  `vite.config.ts`, and adds the font packages the system names to the app's dependencies.
  `--name` names the pair, after the app's directory when it is left out; `--system` names the
  house system the proposal starts from.
  On a terminal, `init` with neither `--brief` nor `--system` asks for the brief, and an empty
  answer keeps the house system. Without a terminal it wears `plain` as before and prints how to
  write the product's own pair. A page with no build (`--framework elements`) takes no `--brief`.
- The skills, the `AGENTS.md` block `polymorph agents` writes, the MCP server's instructions and
  the system card's opening make the brand step the first one: write the system and palette from
  the brief with `theme propose "<brief>" --name <product> --save` (`propose_theme`), because a
  house pairing makes every product look the same.

In development, the theme runtime warns once in the console for each font family the system a
page wears names and the page has not loaded, with the package to install and, for a page with no
build, the stylesheet to link. The Vite plugin's theme module, the module `polymorph emit` vendors
and the no-build files run it (`watchFonts`, `checkFonts` in `@polymorph/engine/runtime`); a
production build leaves it out.

The packages describe Polymorph as a UI library, and carry the `ui-library` keyword.
