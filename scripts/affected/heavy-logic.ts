/**
 * The slow files of the `logic` project, each with what it reads, so `pnpm gate:affected` runs one
 * only when something it reads changed.
 *
 * Every other file of the project runs whenever the project runs. A file joins this table only
 * after someone has read it and listed what it reads: the workspace packages it imports, runs or
 * builds, and the paths outside them it opens. The planner runs a file in the table when:
 *
 * - the file itself changed;
 * - a changed path matches one of its `paths` (globs; one that starts with `!` takes a path back
 *   out of the globs before it);
 * - a changed path lies in the directory of one of its `packages` and is not a test file of any
 *   project (a source file, a fixture, a manifest, a page);
 * - one of its `packages` imports at run time or bundles a package that changed, or reads data
 *   that changed (`design/` for the theme and the registry, `docs/*.md` for the docs site).
 *
 * `pnpm gate:affected --time-logic <report.json>` lists the logic files a vitest JSON report
 * timed over a threshold that this table does not name, so it can be kept current.
 */

export interface HeavyLogicTest {
  /** A test file of the `logic` project, repository-relative. */
  file: string
  /** The workspace packages it imports, runs or builds, by name. */
  packages: string[]
  /** The paths beyond those packages it reads, as globs. */
  paths: string[]
  /** What it reads and why, one entry each. */
  reasons: string[]
}

/** The repository's lint and format settings, which a test reads when it lints or formats as the repository does. */
const LINTERS = ['eslint.config.ts', 'stylelint.config.js', '.prettierrc.json', '.prettierignore']

/**
 * What `buildRegistry` reads beyond the packages it imports: the decisions and specs, the ladder,
 * the React vocabulary as one TypeScript program (which reaches the foundations), the recipes,
 * every framework's tree, and the manifests it takes versions and ranges from. A browser test is
 * in none of those trees.
 */
const REGISTRY_INPUTS = [
  'design/**',
  'docs/rules.md',
  'packages/react-ui/**',
  'packages/recipes/**',
  'packages/{react,vue,svelte,solid,angular,elements}/src/**',
  'packages/{vue,svelte,solid,angular,elements}-ui/src/**',
  'packages/*/package.json',
  'apps/docs/package.json',
  '!packages/*/src/**/*.test.{ts,tsx}',
]

/** The native contracts the emitter and the reference read (`readNativePackage`). */
const NATIVE_CONTRACTS = [
  'platforms/ios/Sources/PolymorphUI/Generated/**',
  'platforms/android/ui/src/generated/**',
]

/** The native starters `polymorph init --platform` copies, and the Android wrapper it adds. */
const NATIVE_STARTERS = [
  'platforms/ios/Starter/**',
  'platforms/android/starter/**',
  'platforms/android/gradlew',
  'platforms/android/gradlew.bat',
  'platforms/android/gradle/**',
]

/** The publish step's rewrites, which the packaging laws run on the built manifest. */
const PUBLISH = ['scripts/publish-packages.mjs', 'scripts/published-*.mjs']

/**
 * The screen page `render_screen` draws in, which the docs site's builder builds in memory
 * (`apps/docs/screen.build.mjs`): its document and modules, the site's themes and fonts it draws
 * with, and the site's configuration and manifest the build reads.
 */
const SCREEN_PAGE = [
  'apps/docs/screen.html',
  'apps/docs/screen.build.mjs',
  'apps/docs/src/screen/**',
  'apps/docs/src/themes.ts',
  'apps/docs/src/fonts.ts',
  'apps/docs/src/fonts.gen.ts',
  'apps/docs/src/llms.ts',
  'apps/docs/vite.config.ts',
  'apps/docs/package.json',
]

/** The packages the screen page draws with, beyond the bins' own. */
const SCREEN_PAGE_PACKAGES = [
  '@polymorph/engine',
  '@polymorph/react',
  '@polymorph/react-ui',
  '@polymorph/recipes',
]

/** The Relay screens the emitters write into the samples app, which their laws compare. */
const RELAY_VIEWS = ['apps/samples/src/relay/**']

/**
 * The packages the CLI's, the MCP server's and the emitter's bins load: each builds the registry
 * from the checkout when it starts.
 */
const TOOLS = [
  '@polymorph/cli',
  '@polymorph/mcp',
  '@polymorph/spec',
  '@polymorph/registry',
  '@polymorph/rules',
  '@polymorph/theme',
  '@polymorph/screen',
  '@polymorph/project',
]

/** The bins' reads beyond those packages. */
const TOOLS_PATHS = [...REGISTRY_INPUTS, ...NATIVE_CONTRACTS, ...LINTERS]

const BINS =
  "runs the CLI's, the MCP server's or the emitter's bin, which builds the registry from the checkout"

/** The project lane's test files (`eval/project-fixture.ts`), which read the same things. */
const PROJECT_LANE = [
  'eval/project.test.ts',
  'eval/project-agents.test.ts',
  'eval/project-stand-in.test.ts',
  'eval/project-parts.test.ts',
]

export const HEAVY_LOGIC: readonly HeavyLogicTest[] = [
  ...PROJECT_LANE.map((file) => ({
    file,
    packages: TOOLS,
    paths: ['eval/**', ...TOOLS_PATHS],
    reasons: [
      'runs eval/run.mjs, which sets each app up with `polymorph init` and judges it with `polymorph check`',
      BINS,
      'judges the scripted harnesses’ screens against the registry, so a member’s props reach it',
    ],
  })),
  {
    file: 'eval/eval.test.ts',
    packages: TOOLS,
    paths: ['eval/**', ...TOOLS_PATHS],
    reasons: [
      'runs eval/run.mjs through the toolbox and the MCP server, and builds the registry',
      'renders the committed eval/README.md from eval/results',
    ],
  },
  {
    file: 'packages/cli/starter-ios.test.ts',
    packages: ['@polymorph/cli', '@polymorph/registry'],
    paths: [...NATIVE_STARTERS, 'platforms/ios/**', 'Package.swift', 'packages/*/package.json'],
    reasons: [
      'writes the iOS starter with `polymorph init --platform ios` and reads its project with xcodebuild; with PM_SWIFT_BUILD=1, which `pnpm gate:ios` sets, builds it with swift build against platforms/ios',
      'builds the registry for its version only; a fault that stops the registry building fails packages/registry/src/registry.test.ts, which runs for every registry input',
    ],
  },
  {
    file: 'packages/cli/starters.test.ts',
    packages: [
      ...TOOLS,
      '@polymorph/engine',
      '@polymorph/recipes',
      '@polymorph/vue',
      '@polymorph/vue-ui',
      '@polymorph/svelte',
      '@polymorph/svelte-ui',
      '@polymorph/solid',
      '@polymorph/solid-ui',
      '@polymorph/angular',
      '@polymorph/angular-ui',
    ],
    paths: [...TOOLS_PATHS, ...PUBLISH],
    reasons: [
      'builds the engine, the rules and the Vue, Svelte, Solid and Angular packages, and installs each starter from those builds',
      'runs each starter’s typecheck, ESLint with the red rules, vite build and its own test',
      BINS,
    ],
  },
  {
    file: 'packages/spec/src/emit-swift.test.ts',
    packages: ['@polymorph/spec', '@polymorph/registry'],
    paths: [...REGISTRY_INPUTS, 'platforms/ios/**', ...RELAY_VIEWS, ...LINTERS],
    reasons: [
      'emits the Relay screens for SwiftUI against the generated contracts and builds platforms/ios/Examples/Relay with swift build',
      'reads the web emissions of the same screens in the samples app',
    ],
  },
  {
    file: 'packages/spec/additions-emit.test.ts',
    packages: [
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/rules',
      '@polymorph/react',
      '@polymorph/react-ui',
      '@polymorph/vue',
      '@polymorph/vue-ui',
      '@polymorph/svelte',
      '@polymorph/svelte-ui',
      '@polymorph/solid',
      '@polymorph/solid-ui',
      '@polymorph/angular',
      '@polymorph/angular-ui',
    ],
    paths: [...REGISTRY_INPUTS, ...NATIVE_CONTRACTS, ...LINTERS],
    reasons: [
      'emits a screen with a design project’s additions for every web framework and both phones',
      'typechecks the React screen with tsc and the Angular screen with ngc against the vocabularies’ source, and compiles the Vue and Svelte screens with their compilers',
      'lints each web screen with the red rules and formats it with the repository’s Prettier settings',
    ],
  },
  {
    file: 'apps/docs/src/studio/starter/starter-builds.test.ts',
    packages: [
      '@polymorph/project',
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/react-ui',
      '@polymorph/solid',
      '@polymorph/solid-ui',
      '@polymorph/angular',
      '@polymorph/angular-ui',
    ],
    paths: ['apps/docs/src/studio/starter/**', 'apps/docs/src/studio/handoff/emit.ts'],
    reasons: [
      'reads the starter project from apps/docs/src/studio/starter/project',
      'emits every starter screen for every web framework as Handoff does',
      'typechecks the React and Solid screens against the vocabularies’ source, compiles the Vue and Svelte screens with their compilers and the Angular screens with ngc',
    ],
  },
  {
    file: 'packages/spec/src/angular.test.ts',
    packages: [
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/rules',
      '@polymorph/angular',
      '@polymorph/angular-ui',
    ],
    paths: [...REGISTRY_INPUTS, ...RELAY_VIEWS, ...LINTERS],
    reasons: [
      'compiles the emitted Angular screens with ngc against the Angular vocabulary’s source',
      'lints them with the red rules and formats them with the repository’s Prettier settings',
      'runs the emitter’s bin, which builds the registry',
    ],
  },
  {
    file: 'packages/cli/src/angular.test.ts',
    packages: [...TOOLS, '@polymorph/angular', '@polymorph/angular-ui'],
    paths: TOOLS_PATHS,
    reasons: [
      'compiles what `polymorph init --framework angular` writes with Angular’s compiler and lints it',
      '`add` is checked against the registry’s Angular shells and the Angular tree',
    ],
  },
  {
    file: 'packages/shells/src/angular.test.ts',
    packages: ['@polymorph/shells', '@polymorph/registry'],
    paths: [...REGISTRY_INPUTS, ...LINTERS],
    reasons: [
      'renders the Angular members from their descriptions against the registry, and formats them',
    ],
  },
  {
    file: 'packages/solid-ui/packaging.test.ts',
    packages: ['@polymorph/solid-ui', '@polymorph/solid', '@polymorph/recipes'],
    paths: PUBLISH,
    reasons: ['builds the Solid vocabulary and its foundation, and reads the published manifest'],
  },
  {
    file: 'packages/spec/emit-bin.test.ts',
    packages: ['@polymorph/spec', '@polymorph/registry', '@polymorph/rules'],
    paths: [...REGISTRY_INPUTS, ...NATIVE_CONTRACTS, ...LINTERS],
    reasons: ['runs `pnpm emit`, which builds the registry, lints what it emits and formats it'],
  },
  {
    file: 'packages/mcp/transcript.test.ts',
    packages: [...TOOLS, ...SCREEN_PAGE_PACKAGES],
    paths: [...TOOLS_PATHS, ...SCREEN_PAGE],
    reasons: [
      'drives the MCP server over stdio, which builds the registry and renders with the docs site’s screen builder',
      'runs the repository’s ESLint on a probe under apps/docs, so the lint configuration reaches it',
      'holds the system card to its character budget',
    ],
  },
  {
    file: 'packages/spec/src/vue.test.ts',
    packages: [
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/rules',
      '@polymorph/vue',
      '@polymorph/vue-ui',
    ],
    paths: [...REGISTRY_INPUTS, ...RELAY_VIEWS, ...LINTERS],
    reasons: [
      'compiles, lints and formats the emitted Vue screens against the Vue vocabulary',
      'runs the emitter’s bin, which builds the registry',
    ],
  },
  {
    file: 'packages/cli/src/frameworks.test.ts',
    packages: [
      ...TOOLS,
      '@polymorph/svelte',
      '@polymorph/svelte-ui',
      '@polymorph/solid',
      '@polymorph/solid-ui',
    ],
    paths: TOOLS_PATHS,
    reasons: [
      'compiles and lints what `polymorph init` writes for Svelte and Solid, against their vocabularies’ sources',
      BINS,
    ],
  },
  {
    file: 'packages/cli/src/init.test.ts',
    packages: [...TOOLS, '@polymorph/react-ui'],
    paths: TOOLS_PATHS,
    reasons: [
      'runs `polymorph init` and `add` for React against the registry and the React tree',
      BINS,
    ],
  },
  {
    file: 'packages/spec/src/emit-kotlin.test.ts',
    packages: ['@polymorph/spec', '@polymorph/registry'],
    paths: [
      ...REGISTRY_INPUTS,
      'platforms/android/**',
      'platforms/ios/Examples/Relay/Screens/**',
      ...LINTERS,
    ],
    reasons: [
      'emits the Relay screens for Compose against the generated contracts and builds platforms/android/examples/relay',
      'reads the iOS example’s screen specs',
    ],
  },
  {
    file: 'packages/elements-ui/packaging.test.ts',
    packages: [
      '@polymorph/elements-ui',
      '@polymorph/elements',
      '@polymorph/engine',
      '@polymorph/registry',
      '@polymorph/solid-ui',
      '@polymorph/recipes',
    ],
    paths: [...PUBLISH, 'design/**'],
    reasons: [
      'builds the elements vocabulary with its no-build files, over the Solid members and the recipes',
      'reads the systems in design/systems for the theme sheets it ships',
    ],
  },
  {
    file: 'packages/tools/packaging.test.ts',
    packages: [...TOOLS, ...SCREEN_PAGE_PACKAGES, '@polymorph/tools', '@polymorph/elements-ui'],
    paths: [...TOOLS_PATHS, ...SCREEN_PAGE, ...PUBLISH, ...NATIVE_STARTERS, 'LICENSE', 'NOTICE'],
    reasons: [
      'builds and packs the tools as the publish step does: the registry, the screen page, the elements’ no-build files and the native starters',
      'runs the installed bins and the MCP server outside the checkout',
    ],
  },
  {
    file: 'packages/shells/src/solid.test.ts',
    packages: ['@polymorph/shells', '@polymorph/registry'],
    paths: [...REGISTRY_INPUTS, ...LINTERS],
    reasons: [
      'renders the Solid members from their descriptions against the registry, and formats them',
    ],
  },
  {
    file: 'packages/cli/src/vue.test.ts',
    packages: [...TOOLS, '@polymorph/vue', '@polymorph/vue-ui'],
    paths: TOOLS_PATHS,
    reasons: [
      'compiles and lints what `polymorph init --framework vue` writes, and `add` against the Vue tree',
      BINS,
    ],
  },
  {
    file: 'apps/docs/src/member-slug.test.ts',
    packages: ['@polymorph/engine', '@polymorph/registry'],
    paths: REGISTRY_INPUTS,
    reasons: [
      'compares the engine’s gallery slug with the registry’s member slug over every member the registry builds',
    ],
  },
  {
    file: 'packages/shells/src/shells.test.ts',
    packages: [
      '@polymorph/shells',
      '@polymorph/registry',
      '@polymorph/elements',
      '@polymorph/engine',
    ],
    paths: [...REGISTRY_INPUTS, ...LINTERS],
    reasons: [
      'the freshness law: every file `pnpm shells` writes into the vocabularies and the foundations is what it writes now',
    ],
  },
  {
    file: 'packages/spec/src/svelte.test.ts',
    packages: [
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/rules',
      '@polymorph/svelte',
      '@polymorph/svelte-ui',
    ],
    paths: [...REGISTRY_INPUTS, ...RELAY_VIEWS, ...LINTERS],
    reasons: [
      'compiles, lints and formats the emitted Svelte screens against the Svelte vocabulary',
      'runs the emitter’s bin, which builds the registry',
    ],
  },
  {
    file: 'packages/spec/src/command.test.ts',
    packages: ['@polymorph/spec', '@polymorph/registry'],
    paths: [...REGISTRY_INPUTS, ...LINTERS],
    reasons: ['emits design/screens/ticket.json through the command against the registry'],
  },
  {
    file: 'packages/spec/src/solid.test.ts',
    packages: [
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/rules',
      '@polymorph/solid',
      '@polymorph/solid-ui',
    ],
    paths: [...REGISTRY_INPUTS, ...RELAY_VIEWS, ...LINTERS],
    reasons: [
      'compiles, lints and formats the emitted Solid screens against the Solid vocabulary',
      'runs the emitter’s bin, which builds the registry',
    ],
  },
  {
    file: 'packages/spec/reference.test.ts',
    packages: ['@polymorph/spec', '@polymorph/registry'],
    paths: [...REGISTRY_INPUTS, ...NATIVE_CONTRACTS, 'docs/screen-spec.md'],
    reasons: [
      'docs/screen-spec.md is what `pnpm spec:reference` writes from the format, the registry and the native contracts',
    ],
  },
  {
    file: 'packages/screen/src/streaming.test.ts',
    packages: ['@polymorph/screen', '@polymorph/registry', '@polymorph/spec'],
    paths: [],
    reasons: [
      'the streaming reader over the screen core’s vocabulary table, which the registry writes',
    ],
  },
  {
    file: 'packages/mcp/src/render.test.ts',
    packages: [...TOOLS, ...SCREEN_PAGE_PACKAGES],
    paths: [...TOOLS_PATHS, ...SCREEN_PAGE],
    reasons: [
      '`render_screen` builds the docs site’s screen page (apps/docs/screen.build.mjs) and draws it in Chromium',
    ],
  },
  {
    file: 'packages/native/src/kotlin.test.ts',
    packages: ['@polymorph/native', '@polymorph/registry', '@polymorph/engine'],
    paths: [...REGISTRY_INPUTS, 'platforms/android/**'],
    reasons: [
      'the Kotlin contracts are what the generator writes from the registry, the recipes and the engine’s brand icons',
    ],
  },
  {
    file: 'packages/registry/src/card.test.ts',
    packages: ['@polymorph/registry', '@polymorph/theme'],
    paths: REGISTRY_INPUTS,
    reasons: [
      'builds the registry and holds the system card to its budget',
      'parses each system example the card prints against the theme’s system schema',
      'walks what a vendored install copies, and reads each foundation’s index',
    ],
  },
  {
    file: 'packages/mcp/src/verbs.test.ts',
    packages: [...TOOLS, ...SCREEN_PAGE_PACKAGES],
    paths: [...TOOLS_PATHS, ...SCREEN_PAGE, 'platforms/ios/Examples/Relay/Screens/**'],
    reasons: [
      'runs every CLI verb that asks the server, which builds the registry and renders with the docs site’s screen builder',
      'emits the iOS example’s settings screen',
    ],
  },
  {
    file: 'packages/cli/src/plugin.test.ts',
    packages: ['@polymorph/cli', '@polymorph/registry'],
    paths: [
      ...REGISTRY_INPUTS,
      'plugins/**',
      '.claude-plugin/**',
      '.agents/**',
      'scripts/agents.mjs',
      'packages/tools/server.json',
    ],
    reasons: [
      'the plugin, its marketplaces and the server listing are what `pnpm agents` writes from the CLI’s skills and the registry',
    ],
  },
  {
    file: 'packages/angular-ui/server-render.test.ts',
    packages: ['@polymorph/angular-ui', '@polymorph/conformance'],
    paths: [],
    reasons: [
      'renders every fixture entry of the Angular vocabulary on a server and hydrates it, through Vite',
    ],
  },
  {
    file: 'packages/theme/src/swift-build.test.ts',
    packages: ['@polymorph/theme', '@polymorph/engine'],
    paths: ['platforms/ios/**', 'design/**'],
    reasons: [
      'builds platforms/ios with swift build and swift test, and type-checks the token sources with a probe the theme emits',
    ],
  },
  {
    file: 'packages/react/packaging.test.ts',
    packages: ['@polymorph/react'],
    paths: [
      ...PUBLISH,
      'packages/react-ui/src/overlays/trigger-anchor.tsx',
      'packages/*/package.json',
    ],
    reasons: [
      'builds the React foundation and reads its published manifest',
      'compares one module with the vocabulary’s trigger anchor, and reads the other packages’ manifests',
    ],
  },
  {
    file: 'packages/rules/src/rules/third-party.test.ts',
    packages: ['@polymorph/rules'],
    paths: [],
    reasons: ['runs every application rule through `verify`, the path the MCP server takes'],
  },
  {
    file: 'packages/native/src/contracts.test.ts',
    packages: ['@polymorph/native', '@polymorph/registry', '@polymorph/engine'],
    paths: [...REGISTRY_INPUTS, 'platforms/ios/**'],
    reasons: [
      'the Swift contracts are what the generator writes from the registry, the recipes and the engine’s brand icons',
    ],
  },
  {
    file: 'packages/engine/packaging.test.ts',
    packages: ['@polymorph/engine'],
    paths: [...PUBLISH, 'design/**'],
    reasons: [
      'builds the engine, with the theme and the decisions it compiles, and reads the manifest',
    ],
  },
  {
    file: 'packages/vue/packaging.test.ts',
    packages: ['@polymorph/vue'],
    paths: PUBLISH,
    reasons: ['builds the Vue foundation and reads its published manifest'],
  },
  {
    file: 'packages/cli/init.test.ts',
    packages: [
      ...TOOLS,
      '@polymorph/engine',
      '@polymorph/react',
      '@polymorph/react-ui',
      '@polymorph/recipes',
    ],
    paths: [...TOOLS_PATHS, ...PUBLISH],
    reasons: [
      'builds the engine, the rules and the React packages, installs the app `polymorph init` writes from them, and runs its typecheck, ESLint, vite build and test',
      BINS,
    ],
  },
  {
    file: 'packages/cli/scratch.test.ts',
    packages: [
      ...TOOLS,
      '@polymorph/engine',
      '@polymorph/react',
      '@polymorph/react-ui',
      '@polymorph/recipes',
    ],
    paths: [...TOOLS_PATHS, ...PUBLISH],
    reasons: [
      'vendors members into a scratch app with `polymorph add`, builds it and draws it in Chromium',
      'builds the engine, the rules and the React foundation it installs',
    ],
  },
  {
    file: 'packages/spec/src/elements.test.ts',
    packages: [
      '@polymorph/spec',
      '@polymorph/registry',
      '@polymorph/rules',
      '@polymorph/elements-ui',
    ],
    paths: [...REGISTRY_INPUTS, ...LINTERS],
    reasons: ['emits screens as an HTML page of elements and runs the emitter’s bin'],
  },
  {
    file: 'packages/vue-ui/packaging.test.ts',
    packages: ['@polymorph/vue-ui', '@polymorph/recipes'],
    paths: PUBLISH,
    reasons: ['builds the Vue vocabulary and reads its published manifest'],
  },
  {
    file: 'packages/solid-ui/server-render.test.ts',
    packages: ['@polymorph/solid-ui', '@polymorph/conformance'],
    paths: [],
    reasons: [
      'renders every fixture entry of the Solid vocabulary on a server, hydrates it and compares it with a mount',
    ],
  },
  {
    file: 'packages/registry/src/registry.test.ts',
    packages: ['@polymorph/registry', '@polymorph/rules', '@polymorph/theme'],
    paths: REGISTRY_INPUTS,
    reasons: ['builds the registry twice and holds it to its schema and to the whole vocabulary'],
  },
  {
    file: 'packages/theme/src/color/resolve.test.ts',
    packages: ['@polymorph/theme'],
    paths: ['design/**'],
    reasons: ['resolves every example pairing and seed the theme reads from design/'],
  },
  {
    file: 'packages/solid/packaging.test.ts',
    packages: ['@polymorph/solid'],
    paths: [...PUBLISH, 'packages/engine/package.json'],
    reasons: [
      'builds the Solid foundation and reads its published manifest',
      'compares its engine range with the engine’s manifest',
    ],
  },
  {
    file: 'packages/svelte-ui/packaging.test.ts',
    packages: ['@polymorph/svelte-ui', '@polymorph/svelte', '@polymorph/recipes'],
    paths: PUBLISH,
    reasons: [
      'builds the Svelte vocabulary with the Svelte foundation’s packaging script, and reads its published manifest',
      'reads the recipes each built member imports',
    ],
  },
  {
    file: 'packages/elements/packaging.test.ts',
    packages: ['@polymorph/elements'],
    paths: [...PUBLISH, 'packages/solid/package.json'],
    reasons: [
      'builds the elements foundation and reads its published manifest',
      'compares its Solid range with the Solid foundation’s manifest',
    ],
  },
  {
    file: 'packages/screen/packaging.test.ts',
    packages: ['@polymorph/screen'],
    paths: PUBLISH,
    reasons: ['builds the run-time core, which bundles the registry’s table and the spec’s check'],
  },
  {
    file: 'packages/project/packaging.test.ts',
    packages: ['@polymorph/project', '@polymorph/theme'],
    paths: PUBLISH,
    reasons: ['builds the design project core, which bundles the theme engine'],
  },
  {
    file: 'packages/svelte/packaging.test.ts',
    packages: ['@polymorph/svelte'],
    paths: PUBLISH,
    reasons: ['builds the Svelte foundation and reads its published manifest'],
  },
  {
    file: 'packages/vue-ui/server-render.test.ts',
    packages: ['@polymorph/vue-ui', '@polymorph/conformance'],
    paths: [],
    reasons: ['renders every fixture entry of the Vue vocabulary on a server and hydrates it'],
  },
  {
    file: 'packages/svelte-ui/server-render.test.ts',
    packages: ['@polymorph/svelte-ui', '@polymorph/conformance'],
    paths: [],
    reasons: [
      'renders every fixture entry of the Svelte vocabulary on a server and hydrates it in jsdom',
    ],
  },
]
