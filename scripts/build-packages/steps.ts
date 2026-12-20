/**
 * The published packages `pnpm build:packages` builds, each with the builds it waits for.
 *
 * A build reads the other workspace packages' sources, through their `exports`, and writes only its
 * own `dist/`. So two builds run at once unless one reads what the other writes, and each `after`
 * below names such a read. The list is in an order that builds each package after everything it
 * waits for, so it can be run one at a time as it stands (`scheduleFaults` holds it to that).
 *
 * Every build waits for the engine's. Only the Angular builds are known to read the engine's
 * `dist/`; the others wait so that no build starts beside the one every other package imports.
 */

export interface PackageBuild {
  /** The workspace package, by name. */
  readonly name: string
  /** The builds it waits for, by name. */
  readonly after: readonly string[]
  /** What it reads of each build it waits for, when that is more than the engine's order. */
  readonly reads?: string
}

const ENGINE = '@polymorph/engine'

export const PACKAGE_BUILDS: readonly PackageBuild[] = [
  { name: ENGINE, after: [] },
  { name: '@polymorph/rules', after: [ENGINE] },
  { name: '@polymorph/screen', after: [ENGINE] },
  { name: '@polymorph/react', after: [ENGINE] },
  { name: '@polymorph/react-ui', after: [ENGINE] },
  { name: '@polymorph/vue', after: [ENGINE] },
  { name: '@polymorph/vue-ui', after: [ENGINE] },
  { name: '@polymorph/svelte', after: [ENGINE] },
  { name: '@polymorph/svelte-ui', after: [ENGINE] },
  { name: '@polymorph/solid', after: [ENGINE] },
  { name: '@polymorph/solid-ui', after: [ENGINE] },
  { name: '@polymorph/elements', after: [ENGINE] },
  { name: '@polymorph/elements-ui', after: [ENGINE] },
  {
    name: '@polymorph/angular',
    after: [ENGINE],
    reads: "ng-packagr maps `@polymorph/engine` to the engine's `dist/types`",
  },
  {
    name: '@polymorph/angular-ui',
    after: [ENGINE, '@polymorph/angular'],
    reads:
      "ng-packagr maps `@polymorph/angular` to the foundation's `dist/` and the engine to its `dist/types`",
  },
  { name: '@polymorph/project', after: [ENGINE] },
  {
    name: '@polymorph/tools',
    after: [ENGINE, '@polymorph/elements-ui'],
    reads: "copies the elements' no-build files and prerenderer from `elements-ui`'s `dist/`",
  },
]
