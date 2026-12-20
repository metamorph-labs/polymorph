/**
 * The `logic` files the coverage run leaves out, each with its reason. `pnpm test:logic` runs the
 * `logic` project in two halves that together run every file once: `pnpm test:coverage`, every
 * file not listed here, measured with coverage, and `pnpm test:unmeasured`, the files listed here,
 * without it. `vitest.config.ts` makes the halves from this list when `PM_LOGIC_HALF` is
 * `measured` or `unmeasured`; with the variable unset the project is whole.
 *
 * Coverage measures the eight packages its `include` names, and only code that runs in the test's
 * own process. A file belongs here when leaving it out of the coverage run cannot lower a
 * threshold:
 *
 *  - `spawns`: its work runs in child processes (a build, a bin, a compiler, an eval), where
 *    coverage measures nothing. What it runs in its own process of a measured package is the
 *    registry's build, a constant or a module's top level, which the measured files run alike.
 *  - `reads the tree only`: it reads files as text and runs no code of a measured package beyond
 *    what the measured files run alike.
 *  - `imports no measured package`: no module it imports, directly or through others, is a
 *    measured package's source.
 *
 * A file not listed is measured, so a new test is measured until it is listed. The laws in
 * `unmeasured.test.ts` hold every entry to a `logic` file, a file of a measured package's `src/` to
 * `spawns` or `reads the tree only`, a `spawns` entry to a module that starts a child process, and
 * an `imports no measured package` entry to its imports, and they check that the two halves the
 * configuration makes are every `logic` file, once.
 */

export type UnmeasuredReason = 'spawns' | 'reads the tree only' | 'imports no measured package'

export interface UnmeasuredFile {
  /** The test file, repository-relative. */
  file: string
  reason: UnmeasuredReason
  /** What the file runs in its own process of a measured package, or what it runs instead. */
  note: string
}

/** The value of `PM_LOGIC_HALF` that selects a half of the `logic` project. */
export type LogicHalf = 'measured' | 'unmeasured'

export const UNMEASURED: readonly UnmeasuredFile[] = [
  {
    file: 'eval/project.test.ts',
    reason: 'spawns',
    note: 'the four runs of the project lane, each a scripted harness and `polymorph check` in child processes; in process it reads what they wrote',
  },
  {
    file: 'eval/project-agents.test.ts',
    reason: 'spawns',
    note: 'one eval of the project lane, a scripted harness and `polymorph check` in child processes',
  },
  {
    file: 'eval/project-stand-in.test.ts',
    reason: 'spawns',
    note: 'one eval of the project lane through a stand-in harness, in child processes',
  },
  {
    file: 'eval/project-parts.test.ts',
    reason: 'spawns',
    note: 'the refusals and a signal start `eval/run.mjs`; in process the judge loads the registry and checks one lawful spec',
  },
  {
    file: 'packages/cli/starter-ios.test.ts',
    reason: 'spawns',
    note: '`swift build` of the iOS starter, which only `pnpm gate:ios` runs (`PM_SWIFT_BUILD=1`), and `xcodebuild -list` of its project',
  },
  {
    file: 'packages/cli/starter-android.test.ts',
    reason: 'spawns',
    note: 'Gradle builds of the Android starter, which only `pnpm gate:android` runs',
  },
  {
    file: 'packages/cli/starters.test.ts',
    reason: 'spawns',
    note: 'the CLI writes and builds each framework starter in child processes',
  },
  {
    file: 'packages/cli/init.test.ts',
    reason: 'spawns',
    note: 'the published builds and the CLI run in child processes; in process it builds the registry and renders its card',
  },
  {
    file: 'packages/mcp/transcript.test.ts',
    reason: 'spawns',
    note: 'the MCP server runs as a child process; in process it reads constants',
  },
  {
    file: 'packages/tools/packaging.test.ts',
    reason: 'spawns',
    note: 'the published build of the tools; in process it names the files of the registry it ships',
  },
  {
    file: 'packages/elements-ui/packaging.test.ts',
    reason: 'spawns',
    note: 'the published build of the elements vocabulary; in process it reads constants',
  },
  { file: 'packages/engine/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/react/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/react-ui/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/vue/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/vue-ui/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/svelte/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/svelte-ui/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/solid/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/solid-ui/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/angular/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/angular-ui/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/elements/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/screen/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/project/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  { file: 'packages/rules/packaging.test.ts', reason: 'spawns', note: 'the published build' },
  {
    file: 'packages/angular-ui/server-render.test.ts',
    reason: 'imports no measured package',
    note: 'renders the Angular members on the server',
  },
  {
    file: 'packages/solid-ui/server-render.test.ts',
    reason: 'imports no measured package',
    note: 'renders the Solid members on the server',
  },
  {
    file: 'packages/vue-ui/server-render.test.ts',
    reason: 'imports no measured package',
    note: 'renders the Vue members on the server',
  },
  {
    file: 'packages/svelte-ui/server-render.test.ts',
    reason: 'imports no measured package',
    note: 'renders the Svelte members on the server',
  },
  {
    file: 'scripts/affected/plan.test.ts',
    reason: 'imports no measured package',
    note: 'plans the affected gate from the tree',
  },
]

/** The listed files, as the `logic` project's include patterns for the unmeasured half. */
export const UNMEASURED_FILES: readonly string[] = UNMEASURED.map((entry) => entry.file)

/** The half `PM_LOGIC_HALF` names, or `undefined` for the whole project; any other value throws. */
export function logicHalf(value: string | undefined): LogicHalf | undefined {
  if (value === undefined || value === '') return undefined
  if (value === 'measured' || value === 'unmeasured') return value
  throw new Error(`PM_LOGIC_HALF is "${value}": it is measured, unmeasured or unset`)
}

/**
 * The `logic` project's include and exclude patterns for a half: the measured half leaves the
 * listed files out, and the unmeasured half includes only them.
 */
export function logicPatterns(
  half: LogicHalf | undefined,
  include: readonly string[],
  exclude: readonly string[],
): { include: string[]; exclude: string[] } {
  if (half === 'measured')
    return { include: [...include], exclude: [...exclude, ...UNMEASURED_FILES] }
  if (half === 'unmeasured') return { include: [...UNMEASURED_FILES], exclude: [...exclude] }
  return { include: [...include], exclude: [...exclude] }
}
