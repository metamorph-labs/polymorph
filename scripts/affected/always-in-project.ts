/**
 * What `pnpm gate:affected` needs beside vitest's import graph to run part of a browser project.
 *
 * When a change reaches a browser project only through modules its tests import, the plan runs
 * `vitest related <changed files> --project <name>`: the test files that import a changed file,
 * directly or through other modules. Vitest follows the imports it transforms. It does not follow a
 * query import (`?raw`, `?url`), a file read with `fetch` or from disk, the setup files, the
 * project's configuration, or a stylesheet another stylesheet `composes` from. So:
 *
 * - `ALWAYS_IN_PROJECT` lists, by project, the test files that read a module outside the import
 *   graph (`./Member.tsx?raw`, `./x.module.css?raw`), or read a file vitest cannot name (`fetch`,
 *   a read from disk). Each runs whenever its project runs in part. A test that reads only files
 *   that are not modules (a spec, a JSON document, a picture) needs no entry: a change to such a
 *   file runs every project it reaches whole. A law holds every browser test to this table.
 * - `WHOLE_PROJECT` lists the paths whose change runs every project it reaches whole: the
 *   foundations, which every member and every setup file import, the theme and the engine, what
 *   the setup files import, and the build configuration. A change to a project's own setup file
 *   runs that project whole. A law holds each setup file's imports to this table.
 * - The planner adds to a changed stylesheet the stylesheets that compose from it, which the
 *   members import (`Facts.composedBy`).
 *
 * A changed file that is not a module vitest transforms (a JSON document, a picture, a text page)
 * or a deleted one runs the projects it reaches whole too.
 */

export interface AlwaysEntry {
  /** A test file of the project, repository-relative. */
  file: string
  /** What it reads outside the import graph. */
  reason: string
}

/** By the Chromium project's name. The Firefox and WebKit twins run the same files. */
export const ALWAYS_IN_PROJECT: Readonly<Record<string, readonly AlwaysEntry[]>> = {
  docs: [
    {
      file: 'apps/docs/src/studio/engine/engine.browser.test.ts',
      reason:
        'reads committed emitted screens with `?raw` and compares the worker’s output to them',
    },
    {
      file: 'apps/docs/src/studio/live/LiveConnection.test.tsx',
      reason:
        'starts the live link’s bridge through browser commands, which the configuration imports from `bridge.commands.ts`',
    },
  ],
  ui: [
    {
      file: 'packages/react-ui/src/selectors.test.ts',
      reason: 'reads recipes and the icon stylesheet with `?raw` and holds their selectors',
    },
    {
      file: 'packages/react-ui/src/wiring.test.ts',
      reason: 'reads the states fixtures, the galleries and their tests with `?raw`',
    },
    {
      file: 'packages/react-ui/src/conventions/reduced-motion.test.ts',
      reason: 'reads every recipe with `?raw`',
    },
    {
      file: 'packages/react-ui/src/controls/image-editor.test.tsx',
      reason: 'reads its member’s source with `?raw`, and fetches a picture',
    },
    {
      file: 'packages/react-ui/src/overlays/dialog.test.tsx',
      reason: 'reads its recipe with `?raw`',
    },
    {
      file: 'packages/react-ui/src/overlays/sheet.test.tsx',
      reason: 'reads the menu, popover and sheet recipes with `?raw`',
    },
  ],
}

export interface WholeEntry {
  /** Globs; one that starts with `!` takes a path back out of the globs before it. */
  match: readonly string[]
  reason: string
}

/** The paths whose change runs every browser project it reaches whole. */
export const WHOLE_PROJECT: readonly WholeEntry[] = [
  {
    match: ['packages/{react,vue,svelte,solid,angular,elements}/**'],
    reason: 'a foundation, which every member, every setup file and every mount helper import',
  },
  {
    match: ['packages/theme/**'],
    reason: 'the theme, which the engine compiles into the tokens every member reads',
  },
  {
    match: ['packages/engine/**', '!packages/engine/src/conventions/**'],
    reason:
      'the engine, which every foundation re-exports and every setup file reaches; a convention is left to the import graph, since only the members that follow it import it',
  },
  {
    match: ['apps/*/src/test/theme-module.ts'],
    reason: 'the module an app project’s configuration puts in place of `virtual:polymorph/theme`',
  },
  {
    match: [
      'packages/{vue,svelte,solid,angular,elements}-ui/src/mount.ts',
      'packages/svelte-ui/src/MountedEntry.svelte',
    ],
    reason: 'a mount helper a setup file imports',
  },
  {
    match: ['packages/conformance/src/warnings.ts'],
    reason: 'the expected warnings, which every mount helper declares a fixture’s through',
  },
  {
    match: ['packages/recipes/src/base.css'],
    reason: 'the base layer every setup file imports',
  },
  {
    match: ['packages/react-ui/src/overlays/toast-store.ts'],
    reason: 'the toast store each app’s setup file empties after every test',
  },
  {
    match: [
      '{packages,apps}/*/vite.config.*',
      '{packages,apps}/*/vite.build.config.*',
      '{packages,apps}/*/vitest.plugins.*',
    ],
    reason: 'a project’s or a package’s build configuration',
  },
  {
    match: ['apps/docs/src/screen/serve.ts'],
    reason:
      'the plugin that serves the screen page to a sandboxed frame, which the docs app’s server and the docs project’s configuration load',
  },
]

/**
 * What each setup file's workspace imports stand for, beyond a foundation or the engine: the files
 * whose change runs the project whole. A setup file that imports a vocabulary's index loads every
 * member, and is held to the one module it uses.
 */
export const SETUP_IMPORTS: Readonly<Record<string, readonly string[]>> = {
  '@polymorph/recipes/base.css': ['packages/recipes/src/base.css'],
  '@polymorph/conformance/warnings': ['packages/conformance/src/warnings.ts'],
  '@polymorph/react-ui': ['packages/react-ui/src/overlays/toast-store.ts'],
}
