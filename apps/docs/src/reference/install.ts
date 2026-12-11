import { peerDependencies as ANGULAR_PEERS } from '../../../../packages/angular-ui/package.json'
import { peerDependencies as REACT_PEERS } from '../../../../packages/react-ui/package.json'
import { peerDependencies as SOLID_PEERS } from '../../../../packages/solid-ui/package.json'
import { peerDependencies as SVELTE_PEERS } from '../../../../packages/svelte-ui/package.json'
import { peerDependencies as VUE_PEERS } from '../../../../packages/vue-ui/package.json'
import { SITE } from '../site'
import { REGISTRY } from '../registry'
import { PUBLISHED_NAMES, TOOLS_NAME } from './facts'

/**
 * The install page's content as data: one entry per framework and platform, each with how to
 * start a new app and how to add Polymorph to an app that exists.
 *
 * Every command, package name and file comes from `docs/consuming.md`, `docs/frameworks.md` and
 * the CLI's own templates (`packages/cli/src/init*.ts`). Versions and ranges come from the
 * registry, so the page names the release the registry was built from.
 */

/** The release the registry was built from. The release tag is `v` and this version. */
export const RELEASE = REGISTRY.version

/** The guide the page links for the full setup: `docs/consuming.md`, as the site publishes it. */
export const GUIDE = '/guides/consuming'

/** The system `polymorph init` themes a new app with (`packages/cli/src/plan.ts`). */
export const INIT_SYSTEM = 'plain'

/**
 * The CLI and the MCP server, the published package, run with `npx` by its scoped name. It needs no
 * copy of the repository, and runs in the directory it is started in.
 *
 * `@latest` rather than this release's number: the site is rebuilt for each release, so the latest
 * is the release it describes, and a command a reader keeps stays current. A bare name is not
 * used either, because `npx` then runs a copy it already has in its cache, however old.
 */
export const TOOLS = `npx -y ${TOOLS_NAME}@latest`

/** The one block that takes a reader from nothing to a running app. */
export const QUICK_START = [`${TOOLS} init my-app`, 'cd my-app && npm run dev'].join('\n')

/** The same, with the starter `--template app` writes (`packages/cli/src/init-template.ts`). */
export const STARTER = [`${TOOLS} init my-app --template app`, 'cd my-app && npm run dev'].join(
  '\n',
)

/** What `polymorph init` writes for React, from the table in `docs/consuming.md`. */
export const INIT_WRITES: readonly { title: string; description: string; file: string }[] = [
  {
    title: 'The packages',
    description: 'The components, the theme engine and the lint rules.',
    file: 'package.json',
  },
  {
    title: 'A theme',
    description: `The ${INIT_SYSTEM} look, ready to change or swap whenever you like.`,
    file: 'src/theme/',
  },
  {
    title: 'The lint rules',
    description:
      'Checks that keep one-off styling out of your screens, so everything stays consistent.',
    file: 'eslint.config.js',
  },
  {
    title: 'Set up for your agent',
    description: 'Everything Claude Code, Codex or Cursor needs to build with Polymorph.',
    file: '.mcp.json',
  },
  {
    title: 'A first screen',
    description: 'A simple page to build from.',
    file: 'src/screens/',
  },
]

export interface Snippet {
  title: string
  help?: string
  code: string
  /** The language CodeBlock draws the code in, by the name a fence would give it. */
  language: string
}

export interface Target {
  value: string
  label: string
  /** One line on what the reader gets. */
  intro: string
  /** How to start a new app, when there is a command for it. */
  create?: Snippet
  /** How to add Polymorph to an app that exists, step by step. */
  add: readonly Snippet[]
  /** The heading over `add`, when it is not about an app that exists. */
  addTitle?: string
  /** The version of its framework a web target's packages need. */
  floor?: Floor
  /** The section of `docs/consuming.md` with the rest. */
  anchor: string
}

/**
 * The version of a framework its Polymorph packages need: the peer range the vocabulary's
 * manifest declares, read from the manifest itself, so the page cannot state another.
 * `install.test.ts` holds the foundation's range to the same one.
 */
export interface Floor {
  /** The framework's name in a sentence. */
  name: string
  /** The framework's package, which the vocabulary names as a peer. */
  package: string
  /** The peer range: a caret on the lowest version that works. */
  range: string
  /**
   * The framework has released the major the range stops below. The page then says that major
   * is not supported yet, because a reader who starts an app today gets it.
   */
  nextMajorOut?: boolean
}

const floorOf = (
  name: string,
  pkg: string,
  peers: Readonly<Record<string, string>>,
  nextMajorOut = false,
): Floor => ({ name, package: pkg, range: peers[pkg] ?? '', nextMajorOut })

/**
 * A floor in a sentence: "Needs React 19." for `^19.0.0`, "Needs Vue 3.5 or a later 3.x." for
 * `^3.5.0`, and the next major named when it is out and not supported.
 */
export function needs(floor: Floor): string {
  const [, major, minor, patch] = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(floor.range) ?? []
  if (major === undefined) return `Needs ${floor.name} ${floor.range}.`
  const lowest =
    minor === '0' && patch === '0'
      ? major
      : patch === '0'
        ? `${major}.${minor}`
        : `${major}.${minor}.${patch}`
  const later = lowest === major ? '' : ` or a later ${major}.x`
  const next = floor.nextMajorOut ? ` ${floor.name} ${Number(major) + 1} isn’t supported yet.` : ''
  return `Needs ${floor.name} ${lowest}${later}.${next}`
}

/** Each web framework's floor, by the value of its tab. */
export const FLOORS = {
  react: floorOf('React', 'react', REACT_PEERS),
  vue: floorOf('Vue', 'vue', VUE_PEERS),
  svelte: floorOf('Svelte', 'svelte', SVELTE_PEERS),
  // Solid 2 is on npm as `latest`; the Solid packages are written for Solid 1.
  solid: floorOf('Solid', 'solid-js', SOLID_PEERS, true),
  angular: floorOf('Angular', '@angular/core', ANGULAR_PEERS),
} as const satisfies Record<string, Floor>

const theme = REGISTRY.theme.systems.find((system) => system.name === INIT_SYSTEM)
const PALETTE = theme?.defaultPalette ?? ''

const range = (name: string, framework?: string): string =>
  (framework === undefined
    ? REGISTRY.packages[name]
    : REGISTRY.vendor.frameworks[framework as keyof typeof REGISTRY.vendor.frameworks]?.packages[
        name
      ]) ?? `^${RELEASE}`

const alias = (name: string, framework?: string): string =>
  `"${name}": "npm:${PUBLISHED_NAMES[name]}@${range(name, framework)}"`

/**
 * The font packages of the system the theme step copies, as the registry names them. The theme
 * plugin's module imports each one, so an app that lacks one fails its first build. They are read
 * from the system, so a new default font reaches the page with the registry.
 */
export const THEME_FONTS: readonly string[] = [
  ...new Set((theme?.fonts ?? []).map((font) => font.package)),
].sort()

/** The dependencies an app with a build adds: the engine, its framework's two packages, the theme's fonts, the rules. */
function dependencies(foundation: string, vocabulary: string, framework?: string): string {
  const runtime = [
    alias('@polymorph/engine'),
    alias(foundation, framework),
    alias(vocabulary, framework),
    ...THEME_FONTS.map((font) => `"${font}": "${REGISTRY.packages[font] ?? 'latest'}"`),
  ]
  return [
    '// package.json',
    '"dependencies": {',
    runtime.map((line) => `  ${line}`).join(',\n'),
    '},',
    '"devDependencies": {',
    `  ${alias('@polymorph/rules')}`,
    '}',
  ].join('\n')
}

/**
 * How an app that already exists gets the packages. They are public on npmjs.com, so an install
 * needs no `.npmrc` and no token (`docs/consuming.md`, "Registry access").
 */
const PACKAGES_HELP = `They’re on npm, so there’s nothing to set up first. Each one keeps its short @polymorph name, so your imports match these docs. The fonts are the ones the ${INIT_SYSTEM} theme in the next step uses.`

/** A file of the repository at this release, as a reader downloads it. */
const releaseFile = (path: string): string =>
  `${SITE.repository.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/v${RELEASE}/${path}`

const themeStep: Snippet = {
  title: 'Copy a theme into your project',
  help: 'A theme is two small files: a system and a palette. Start with one of ours and change it later.',
  language: 'bash',
  code: [
    'mkdir -p src/theme',
    `curl -fsSLo src/theme/${INIT_SYSTEM}.json ${releaseFile(`design/systems/${INIT_SYSTEM}.json`)}`,
    `curl -fsSLo src/theme/${PALETTE}.json ${releaseFile(`design/palettes/${PALETTE}.json`)}`,
  ].join('\n'),
}

/** The Vite config `polymorph init` writes, with the framework's own plugin first. */
function viteConfig(importLine: string, call: string, dedupe: readonly string[]): string {
  return `// vite.config.ts
import { polymorphTheme } from '@polymorph/engine/vite'
${importLine}
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    ${call},
    polymorphTheme({
      systems: ['src/theme/${INIT_SYSTEM}.json'],
      palettes: ['src/theme/${PALETTE}.json'],
    }),
  ],
  resolve: { dedupe: [${dedupe.map((name) => `'${name}'`).join(', ')}] },
})`
}

function entryStep(entry: string, extra = ''): Snippet {
  return {
    title: 'Load the theme before anything renders',
    help: 'One import at the top of your entry file, and one line so TypeScript knows about it.',
    language: 'ts',
    code: `// ${entry}\nimport 'virtual:polymorph/theme'${extra}\n\n// src/vite-env.d.ts\n/// <reference types="@polymorph/engine/vite-env" />`,
  }
}

const lintStep: Snippet = {
  title: 'Turn on the lint rules',
  help: 'They catch one-off styling in your screens. Try them on your code with this command, which needs no setup. The full guide shows how to keep them on.',
  language: 'bash',
  code: `${TOOLS} check src`,
}

const createStep = (framework: string | null, dir = 'my-app'): Snippet => ({
  title: 'Start a new app',
  help: 'Run this wherever you keep your projects. It makes the folder for you.',
  language: 'bash',
  code: `${TOOLS} init ${dir}${framework === null ? '' : ` --framework ${framework}`}`,
})

/**
 * What a generated vocabulary ships, against the whole vocabulary: every component, or every one
 * but the few it lacks, by name, so a reader sees how small the gap is and what is in it.
 */
function shipped(framework: string): string {
  const missing = REGISTRY.components
    .filter(
      (component) =>
        component.frameworks[framework as keyof typeof component.frameworks]?.status !== 'native',
    )
    .map((component) => component.name)
  if (missing.length === 0) return `All ${REGISTRY.components.length} components`
  if (missing.length > 3) {
    return `${REGISTRY.components.length - missing.length} of the ${REGISTRY.components.length} components`
  }
  const names =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(', ')} and ${missing.at(-1) as string}`
  return `Every component but ${names}`
}

const nativeClone = `git clone --branch v${RELEASE} ${SITE.repository}`

/**
 * Where jsDelivr serves the elements' no-build files: `dist/cdn/` of the published elements
 * vocabulary, at this release's exact version. unpkg serves the same paths at
 * `https://unpkg.com/<name>@<version>/dist/cdn/`. The version is exact, not a range, so a page
 * changes only when its author changes the address, and an integrity hash stays valid.
 */
export const CDN = `https://cdn.jsdelivr.net/npm/${PUBLISHED_NAMES['@polymorph/elements-ui']}@${RELEASE}/dist/cdn`

/** The no-build file that holds every element in one, which one integrity hash covers. */
const CDN_ALL = 'polymorph-all.js'

/** A font package's stylesheet on jsDelivr, at the lowest version its registry range takes. */
const cdnFont = (font: string): string =>
  `https://cdn.jsdelivr.net/npm/${font}@${(REGISTRY.packages[font] ?? '').replace(/^\^/, '')}/index.css`

/** The `<head>` of a page that loads the elements, its theme and its fonts from jsDelivr. */
function cdnHead(): string {
  return [
    `<html lang="en" data-system="${INIT_SYSTEM}" data-palette="${PALETTE}">`,
    '  <head>',
    `    <script src="${CDN}/prepaint.js"></script>`,
    `    <link rel="stylesheet" href="${CDN}/polymorph.css" />`,
    `    <link rel="stylesheet" href="${CDN}/themes/${INIT_SYSTEM}.css" />`,
    ...THEME_FONTS.map((font) => `    <link rel="stylesheet" href="${cdnFont(font)}" />`),
    `    <script type="module" src="${CDN}/polymorph.js"></script>`,
    '  </head>',
  ].join('\n')
}

export const TARGETS: readonly Target[] = [
  {
    value: 'react',
    label: 'React',
    intro: `All ${REGISTRY.components.length} components, on React Aria and Radix.`,
    create: createStep(null),
    add: [
      {
        title: 'Add the packages',
        help: PACKAGES_HELP,
        language: 'js',
        code: dependencies('@polymorph/react', '@polymorph/react-ui'),
      },
      themeStep,
      {
        title: 'Add the theme plugin',
        language: 'ts',
        code: viteConfig("import react from '@vitejs/plugin-react'", 'react()', [
          'react',
          'react-dom',
        ]),
      },
      entryStep('src/main.tsx'),
      {
        title: 'Use a component',
        language: 'tsx',
        code: `import { Button } from '@polymorph/react-ui'

<Button variant="solid" tone="accent" label="Save" onClick={save} />`,
      },
      lintStep,
    ],
    floor: FLOORS.react,
    anchor: '#installing',
  },
  {
    value: 'vue',
    label: 'Vue',
    intro: `${shipped('vue')}, as Vue single-file components.`,
    create: createStep('vue'),
    add: [
      {
        title: 'Add the packages',
        help: PACKAGES_HELP,
        language: 'js',
        code: dependencies('@polymorph/vue', '@polymorph/vue-ui', 'vue'),
      },
      themeStep,
      {
        title: 'Add the theme plugin',
        language: 'ts',
        code: viteConfig("import vue from '@vitejs/plugin-vue'", 'vue()', ['vue']),
      },
      entryStep('src/main.ts'),
      {
        title: 'Use a component',
        help: 'Props keep their names. An onClick prop is the click event.',
        language: 'html',
        code: `<script setup lang="ts">
import { Button } from '@polymorph/vue-ui'
</script>

<template>
  <Button variant="solid" tone="accent" label="Save" @click="save" />
</template>`,
      },
      lintStep,
    ],
    floor: FLOORS.vue,
    anchor: '#a-vue-app',
  },
  {
    value: 'svelte',
    label: 'Svelte',
    intro: `${shipped('svelte')}, as Svelte 5 components.`,
    create: createStep('svelte'),
    add: [
      {
        title: 'Add the packages',
        help: PACKAGES_HELP,
        language: 'js',
        code: dependencies('@polymorph/svelte', '@polymorph/svelte-ui', 'svelte'),
      },
      themeStep,
      {
        title: 'Add the theme plugin',
        language: 'ts',
        code: viteConfig("import { svelte } from '@sveltejs/vite-plugin-svelte'", 'svelte()', [
          'svelte',
        ]),
      },
      entryStep('src/main.ts'),
      {
        title: 'Use a component',
        help: 'Props keep their React names, callbacks included.',
        language: 'html',
        code: `<script lang="ts">
  import { Button } from '@polymorph/svelte-ui'
</script>

<Button variant="solid" tone="accent" label="Save" onClick={save} />`,
      },
      lintStep,
    ],
    floor: FLOORS.svelte,
    anchor: '#a-svelte-app',
  },
  {
    value: 'solid',
    label: 'Solid',
    intro: `${shipped('solid')}, as Solid components.`,
    create: createStep('solid'),
    add: [
      {
        title: 'Add the packages',
        help: PACKAGES_HELP,
        language: 'js',
        code: dependencies('@polymorph/solid', '@polymorph/solid-ui', 'solid'),
      },
      themeStep,
      {
        title: 'Add the theme plugin',
        language: 'ts',
        code: viteConfig("import solid from 'vite-plugin-solid'", 'solid()', ['solid-js']),
      },
      entryStep('src/main.tsx'),
      {
        title: 'Use a component',
        language: 'tsx',
        code: `import { Button } from '@polymorph/solid-ui'

<Button variant="solid" tone="accent" label="Save" onClick={save} />`,
      },
      lintStep,
    ],
    floor: FLOORS.solid,
    anchor: '#a-solid-app',
  },
  {
    value: 'angular',
    label: 'Angular',
    intro: `${shipped('angular')}, as standalone Angular components.`,
    create: createStep('angular'),
    add: [
      {
        title: 'Add the packages',
        help: PACKAGES_HELP,
        language: 'js',
        code: dependencies('@polymorph/angular', '@polymorph/angular-ui', 'angular'),
      },
      themeStep,
      {
        title: 'Add the theme plugin',
        language: 'ts',
        code: viteConfig(
          "import angular from '@analogjs/vite-plugin-angular'",
          "angular({ tsconfig: './tsconfig.json', jit: false })",
          ['@angular/core', '@angular/common', '@angular/platform-browser'],
        ),
      },
      entryStep('src/main.ts', "\nimport '@polymorph/angular-ui/base.css'"),
      {
        title: 'Use a component',
        help: 'List it in your component’s imports and write it by its selector.',
        language: 'ts',
        code: `import { Button } from '@polymorph/angular-ui'

@Component({
  selector: 'app-root',
  imports: [Button],
  template: \`<pm-button variant="solid" tone="accent" label="Save" (click)="save()" />\`,
})`,
      },
      lintStep,
    ],
    floor: FLOORS.angular,
    anchor: '#an-angular-app',
  },
  {
    value: 'html',
    label: 'HTML',
    intro: `${shipped('elements')}, as tags like <poly-button>. Use them on a static page, a server-rendered template, or with htmx or Turbo. There’s nothing to install and no build step.`,
    create: {
      title: 'Start a new site',
      help: 'This puts the files your page loads into a new folder, ready to serve as they are.',
      language: 'bash',
      code: `${TOOLS} init my-site --framework elements`,
    },
    addTitle: 'Then write your page',
    add: [
      {
        title: 'Use the elements like any other tag',
        help: 'You get an example page to start from. Link the two stylesheets and the script, and every element is ready to use.',
        language: 'html',
        code: `<!doctype html>
<html lang="en" data-system="${INIT_SYSTEM}" data-palette="${PALETTE}">
  <head>
    <script src="polymorph/prepaint.js"></script>
    <link rel="stylesheet" href="polymorph/polymorph-base.css" />
    <link rel="stylesheet" href="polymorph/theme.css" />
    <script type="module" src="polymorph/polymorph.js"></script>
  </head>
  <body>
    <poly-stack gap="5" p="6">
      <poly-heading>Orders</poly-heading>
      <poly-button variant="solid" tone="accent" label="New order"></poly-button>
    </poly-stack>
  </body>
</html>`,
      },
      {
        title: 'Or load the files from a CDN',
        help: `No download at all: jsDelivr serves the same files straight from npm, and unpkg does too. Keep the version in each address, so a new release reaches your page only when you change it. Each house theme comes with its own palette, and the fonts load the same way. To have the browser check every file with an integrity attribute, load ${CDN_ALL} instead of polymorph.js: it holds every component in one file, while polymorph.js fetches each component’s code when it’s first used.`,
        language: 'html',
        code: cdnHead(),
      },
      {
        title: 'Already using a bundler?',
        help: 'Install the two elements packages from npm and import them once.',
        language: 'js',
        code: [
          '// package.json',
          '"dependencies": {',
          `  ${alias('@polymorph/elements', 'elements')},`,
          `  ${alias('@polymorph/elements-ui', 'elements')}`,
          '}',
          '',
          '// your entry',
          "import '@polymorph/elements-ui'",
        ].join('\n'),
      },
    ],
    anchor: '#a-page-with-no-build',
  },
  {
    value: 'ios',
    label: 'iOS',
    intro:
      'The components drawn in SwiftUI, for iOS 17 and macOS 14 or later. A few web-only ones, like Tooltip, have a native stand-in instead.',
    create: {
      title: 'Start a new app',
      help: 'This makes a small app you can open in Xcode and run straight away, with tabs, a list, a settings page and tests. Use --id for your own bundle ID, and --name to call it something else.',
      language: 'bash',
      code: `${TOOLS} init my-app --platform ios --id com.yourcompany.myapp`,
    },
    add: [
      {
        title: 'Add the Swift package',
        help: 'In Xcode, choose File › Add Package Dependencies… and paste the repository’s URL. Each release is a tag, so new ones show up as updates.',
        language: 'swift',
        code: `// Package.swift
dependencies: [.package(url: "${SITE.repository}", from: "${RELEASE}")],
targets: [
  .target(
    name: "App",
    dependencies: [
      .product(name: "PolymorphTokens", package: "polymorph"),
      .product(name: "PolymorphUI", package: "polymorph"),
    ]
  )
]`,
      },
      {
        title: 'Pick a theme at the root and use a component',
        language: 'swift',
        code: `import PolymorphUI

PMBadge(props: .init(children: status, icon: .time))

// At the app's root:
RootView().pmTheme(.terminal_petrol)`,
      },
    ],
    anchor: '#an-ios-app',
  },
  {
    value: 'android',
    label: 'Android',
    intro:
      'The components drawn in Jetpack Compose. The charts and a few web-only components have a stand-in instead.',
    create: {
      title: 'Start a new app',
      help: 'This makes a small app you can open in Android Studio, with a navigation bar, a list, a settings page and tests. Use --id for your own application ID, and --package if your Kotlin package is different.',
      language: 'bash',
      code: `${TOOLS} init my-app --platform android --id com.yourcompany.myapp`,
    },
    add: [
      {
        title: 'Add JitPack to your repositories',
        help: 'JitPack builds the library straight from each release. The first download of a new release can take a few minutes.',
        language: 'kotlin',
        code: `// settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}`,
      },
      {
        title: 'Add the dependencies',
        help: 'Rather build from a copy of the code? Clone the repository at the release tag, then use includeBuild("../polymorph/platforms/android") with dev.polymorph:tokens and dev.polymorph:ui.',
        language: 'kotlin',
        code: `// app/build.gradle.kts
dependencies {
    implementation("com.github.metamorph-labs.polymorph:tokens:v${RELEASE}")
    implementation("com.github.metamorph-labs.polymorph:ui:v${RELEASE}")
}`,
      },
      {
        title: 'Provide a theme and use a component',
        help: 'The theme reaches Material 3 too, so your own Material components match.',
        language: 'kotlin',
        code: `import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.ProvidePMTheme

ProvidePMTheme(PMThemes.terminal_petrol) {
    PMBadge(children = status, icon = PMIconRole.Time)
}`,
      },
    ],
    anchor: '#an-android-app',
  },
  {
    value: 'dart',
    addTitle: 'Set it up',
    label: 'Dart',
    intro:
      'The tokens only, as a Dart package with no dependencies. There are no Flutter components, but your Flutter app can use the same colours, type and spacing.',
    add: [
      {
        title: 'Get the package',
        language: 'bash',
        code: nativeClone,
      },
      {
        title: 'Depend on it',
        language: 'yaml',
        code: `# pubspec.yaml
dependencies:
  polymorph_tokens:
    path: ../polymorph/platforms/dart`,
      },
    ],
    anchor: '#dart-tokens',
  },
]

/** Vendoring members instead of installing the vocabulary (`docs/tooling.md`). */
export const OWN_THE_CODE: Snippet = {
  title: 'Copy, compare, update',
  help: 'Later, diff shows what you’ve changed and what’s new, and update brings new releases into the files you haven’t touched.',
  language: 'bash',
  code: `${TOOLS} add button dialog\n${TOOLS} diff\n${TOOLS} update`,
}

/** Checking and compiling a theme of the reader's own (`docs/theming.md`, `docs/consuming.md`). */
export const THEME_STEPS: readonly Snippet[] = [
  {
    title: 'Check it',
    help: 'This runs the same checks as our own themes, including contrast in light and dark. It also tells you which fonts to install.',
    language: 'bash',
    code: `${TOOLS} theme validate my-system.json my-palette.json`,
  },
  {
    title: 'Use it',
    help: 'Point the theme plugin at your files. If a theme fails a check, the build stops, so a broken one never ships.',
    language: 'ts',
    code: `polymorphTheme({\n  systems: ['design/my-system.json'],\n  palettes: ['design/my-palette.json'],\n})`,
  },
]

/**
 * Setting up a coding agent in an app that already uses Polymorph: the agent files `init` writes,
 * from `polymorph agents`, or the plugin from this repository's marketplace (`docs/harnesses.md`).
 */
export const AGENT_SETUP: readonly Snippet[] = [
  {
    title: 'Set up your agent',
    help: 'Run this in your app to give your agent what it needs. Run it again after you upgrade: anything you’ve edited is kept.',
    language: 'bash',
    code: `${TOOLS} agents`,
  },
  {
    title: 'Or add the plugin',
    help: 'In Claude Code, this sets everything up in one go. Codex works the same way once its command-line tool is installed (npm install -g @openai/codex): codex plugin marketplace add metamorph-labs/polymorph, then codex plugin add polymorph@metamorph-labs.',
    language: 'bash',
    code: 'claude plugin marketplace add metamorph-labs/polymorph\nclaude plugin install polymorph@metamorph-labs',
  },
]

/**
 * The mcpServers entry most clients read (`docs/tooling.md`), as `polymorph init` and
 * `polymorph agents` write it into `.mcp.json`. `install.test.ts` holds it to the CLI's own.
 */
export const MCP_CONFIG = `{
  "mcpServers": {
    "polymorph": {
      "command": "npx",
      "args": ["-y", "${TOOLS_NAME}@^${RELEASE}", "mcp", "--project", "."]
    }
  }
}`
