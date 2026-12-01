---
'@polymorph/tools': patch
'@polymorph/cli': patch
---

`polymorph init <dir> --template app` writes the starter in Vue, Svelte, Solid and Angular as well
as React: add `--framework vue`, `svelte`, `solid` or `angular`. Each is the React starter in the
framework's idiom, with the same members, words and test: an AppShell with a ListPage and a
SettingsPage, a small router of the app's own given once to the foundation's `PageTransitions`,
and a layout test that runs `measureLayout` over each page at 375px and 1280px in Chromium
(`npm test`). The files are `src/App.vue`, `src/App.svelte`, `src/App.tsx` or `src/app.ts`, a
`src/router.ts`, two pages under `src/pages/`, the test and `vitest.config.ts`; the manifest adds
the `test` script, `vitest`, `@vitest/browser-playwright` and `playwright`.

Before, `--template app` with another framework was refused. With `--framework elements` it is
still refused, with a message that a page with no build has no starter and the command that
writes the example page. `init` now checks that the framework ships every member the starter
uses before it writes anything, as it does for the welcome screen.

The `polymorph-setup` and `polymorph-screen` skills say the starter is written in every framework
with a build; run `polymorph agents` to take the new texts.
