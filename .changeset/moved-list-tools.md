---
'@polymorph/tools': patch
'@polymorph/cli': patch
'@polymorph/mcp': patch
---

An app can move to polymorph a screen at a time. It lists the moved files in `moved` in its
`polymorph.json`, as paths or globs from the root; on the packages route the file may hold only
that list. Then:

- `polymorph.eslint.js` and `polymorph.stylelint.js` hold only the listed files to the
  application rules, reading the list each time the lint runs. `no-ghost-tokens` still reads every
  stylesheet. Without the list every file is held, as before; an empty list holds none. Fragments
  written before this release hold every file until `add`, `update` or `init` writes them again.
- `polymorph check` reads only the listed files and notes how many it left out. It also takes
  several paths now, each a directory or a file: `polymorph check src/views/Settings.vue
  src/settings`. Its `--json` report adds `moved`, and `dir` joins the paths it was given.
- `polymorph agents` writes an `AGENTS.md` block that says which files the red rules hold while the
  list exists, and stops saying so once it is removed.
- `add` and `update` keep the list in `polymorph.json`. A `polymorph.json` that holds only the
  list records no install, so `diff` and `update` say nothing has been installed.
- The `polymorph-setup` skill has a new reference, `references/moved.md`, with the procedure: the
  list, the old screens left as they are, the base stylesheet beside the old CSS, old element rules
  kept off moved pages, the old shell's padding around a page member, one light and dark choice
  through `setMode` and `watchMode`, and what to remove when the app has wholly moved. The packages
  reference says to install `stylelint` beside `eslint` even in an app that lints only with ESLint,
  because the ESLint fragment loads it.

`polymorph agents` in an app with no polymorph package yet reads the app's own framework from its
`package.json` (`vue`, `svelte`, `solid-js`, `@angular/core`, or `react` and `next`) before it
falls back to React.

On the vendoring route, a system or palette the app saves under its own name in
`<dir>/themes/systems/` or `<dir>/themes/palettes/`, with its file named by its document's `name`,
is compiled by `add` and `update` beside the catalogue's and recorded by name in `polymorph.json`.
It comes first, so the pre-paint script opens in it and the lint fragments take its values. No
command writes or removes it, and `update` no longer drops it as a name that stopped shipping. A
font it names that `package.json` lacks is named in a note.

On the packages route, `polymorph theme emit <system.json> <palette.json> --lint` writes the
theme's token values into `polymorph.eslint.js` and `polymorph.stylelint.js`, so after a rebrand a
report names the token nearest a raw value in the app's own theme.

`polymorph render --system` and `--palette` take the path of the app's own system or palette
document as well as a shipped name, and `render_screen` takes the documents themselves (with
`moreContrast`, the partner an own palette names). A theme with an own half is admitted under the
theme's laws and drawn in the sheet admission compiles; an unlawful one is not drawn, and the
answer names the law. A font family no shipped system uses is drawn in its fallback stack, and
the answer's `notes` say so.
