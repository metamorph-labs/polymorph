import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildAngular, lockAngularDist } from '../../../../packages/angular/dist-lock'
import { buildAngularUi, lockAngularUiDist } from '../../../../packages/angular-ui/dist-lock'
import { installNodeModules, read, runIn, write } from '../../../../packages/cli/consumer-app'
import { APP_TOOLING, REACT_RANGE } from '../../../../packages/cli/src/init'
import { ANGULAR_INIT } from '../../../../packages/cli/src/init-angular'
import type { FrameworkApp } from '../../../../packages/cli/src/init-app'
import { SOLID_INIT } from '../../../../packages/cli/src/init-solid'
import { SVELTE_INIT } from '../../../../packages/cli/src/init-svelte'
import { VUE_INIT } from '../../../../packages/cli/src/init-vue'
import { buildEngine, lockEngineDist } from '../../../../packages/engine/dist-lock'
import { buildReact, lockReactDist } from '../../../../packages/react/dist-lock'
import { buildReactUi, lockReactUiDist } from '../../../../packages/react-ui/dist-lock'
import { buildRules, lockRulesDist } from '../../../../packages/rules/dist-lock'
import { buildSolid, lockSolidDist } from '../../../../packages/solid/dist-lock'
import { buildSolidUi, lockSolidUiDist } from '../../../../packages/solid-ui/dist-lock'
import { buildSvelte, lockSvelteDist } from '../../../../packages/svelte/dist-lock'
import { buildSvelteUi, lockSvelteUiDist } from '../../../../packages/svelte-ui/dist-lock'
import { buildVue, lockVueDist } from '../../../../packages/vue/dist-lock'
import { buildVueUi, lockVueUiDist } from '../../../../packages/vue-ui/dist-lock'
import { SITE } from '../site'
import { RELEASE, TARGETS, TOOLS, type Snippet } from './install'

/**
 * The install page's steps for an app that already exists, followed for real in an empty
 * directory, as `packages/cli/starters.test.ts` follows `polymorph init`.
 *
 * For each web framework the page offers with a build, the test writes the app the framework's
 * own template gives (the framework, Vite and its plugin, an entry and a root component, and no
 * Polymorph), then does what each of the page's steps says, read from `TARGETS`, the data the
 * page draws: it merges the package step into `package.json`, copies the theme files the `curl`
 * lines name from this checkout, writes the Vite config, puts the entry's imports first, writes
 * the component snippet into the root component, and runs the page's lint command with the
 * checkout's bin. A step it does not know how to follow fails the test, so a new step is followed
 * or the test is changed with it.
 *
 * The app is installed from the packages' builds, with only what its `package.json` declares
 * (`packages/cli/consumer-app.ts`), so a package the steps leave out fails the build, as it would
 * for a reader. The public registry is never asked: the published packages are what is under
 * test, and the gate has no network.
 */

const ROOT = resolve(import.meta.dirname, '../../../..')
const BIN = resolve(ROOT, 'packages/cli/bin/polymorph.js')

/** The Vite config a framework's template writes before Polymorph's plugin is added. */
const viteConfig = (importLine: string, call: string): string =>
  `${importLine}\nimport { defineConfig } from 'vite'\n\nexport default defineConfig({\n  plugins: [${call}],\n})\n`

/** A snippet of the page as its imports and what follows them. */
function split(snippet: string): { imports: string; rest: string } {
  const lines = snippet.split('\n')
  const end = lines.findIndex((line) => line.trim() !== '' && !line.startsWith('import '))
  return {
    imports: lines.slice(0, end).join('\n').trim(),
    rest: lines.slice(end).join('\n').trim(),
  }
}

/** A component that renders the page's JSX snippet, in React or Solid, with `save` defined. */
function jsxComponent(snippet: string): string {
  const { imports, rest } = split(snippet)
  return `${imports}\n\nexport function App() {\n  const save = (): void => undefined\n  return (\n    ${rest}\n  )\n}\n`
}

/** A single-file component's script with `save` defined before it ends. */
const withSave = (component: string): string =>
  component.replace('</script>', '  function save(): void {}\n</script>')

/**
 * An app as the framework's own template writes it, before Polymorph: what it declares, its
 * files, and how the page's component snippet becomes its root component.
 */
interface ExistingApp {
  dependencies: Readonly<Record<string, string>>
  devDependencies: Readonly<Record<string, string>>
  files: Readonly<Record<string, string>>
  /** The root component the page's last step is written into. */
  component: (snippet: string) => { path: string; contents: string }
  /** Where this repository installed the framework and its tools, looked in first. */
  from: readonly string[]
}

const VITE_ENV = '/// <reference types="vite/client" />\n'

/** The pieces of a Vue, Svelte, Solid or Angular app that `polymorph init` also writes. */
function frameworkApp(
  app: FrameworkApp,
  framework: string,
  tools: readonly string[],
  files: Record<string, string>,
  component: ExistingApp['component'],
): ExistingApp {
  return {
    dependencies: app.framework,
    devDependencies: {
      vite: APP_TOOLING.vite as string,
      typescript: APP_TOOLING.typescript as string,
      ...Object.fromEntries(tools.map((tool) => [tool, app.tooling[tool] as string])),
    },
    files: {
      'index.html': app.indexHtml(`existing-${framework}`),
      'tsconfig.json': app.tsconfig,
      'src/vite-env.d.ts': VITE_ENV,
      ...files,
    },
    component,
    from: [
      resolve(ROOT, `packages/${framework}-ui/node_modules`),
      resolve(ROOT, `packages/${framework}/node_modules`),
    ],
  }
}

const EXISTING: Readonly<Record<string, ExistingApp>> = {
  react: {
    dependencies: { react: REACT_RANGE, 'react-dom': REACT_RANGE },
    devDependencies: Object.fromEntries(
      ['vite', 'typescript', '@vitejs/plugin-react', '@types/react', '@types/react-dom'].map(
        (tool) => [tool, APP_TOOLING[tool] as string],
      ),
    ),
    files: {
      'index.html':
        '<!doctype html>\n<html lang="en">\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>\n',
      'vite.config.ts': viteConfig("import react from '@vitejs/plugin-react'", 'react()'),
      'src/vite-env.d.ts': VITE_ENV,
      'src/main.tsx':
        "import { StrictMode } from 'react'\nimport { createRoot } from 'react-dom/client'\n\nimport { App } from './App'\n\ncreateRoot(document.getElementById('root')!).render(\n  <StrictMode>\n    <App />\n  </StrictMode>,\n)\n",
    },
    component: (snippet) => ({ path: 'src/App.tsx', contents: jsxComponent(snippet) }),
    from: [],
  },
  vue: frameworkApp(
    VUE_INIT,
    'vue',
    ['@vitejs/plugin-vue'],
    {
      'vite.config.ts': viteConfig("import vue from '@vitejs/plugin-vue'", 'vue()'),
      'src/main.ts':
        "import { createApp } from 'vue'\n\nimport App from './App.vue'\n\ncreateApp(App).mount('#app')\n",
    },
    (snippet) => ({ path: 'src/App.vue', contents: `${withSave(snippet)}\n` }),
  ),
  svelte: frameworkApp(
    SVELTE_INIT,
    'svelte',
    ['@sveltejs/vite-plugin-svelte'],
    {
      'vite.config.ts': viteConfig(
        "import { svelte } from '@sveltejs/vite-plugin-svelte'",
        'svelte()',
      ),
      'src/main.ts':
        "import { mount } from 'svelte'\n\nimport App from './App.svelte'\n\nmount(App, { target: document.getElementById('app')! })\n",
    },
    (snippet) => ({ path: 'src/App.svelte', contents: `${withSave(snippet)}\n` }),
  ),
  solid: frameworkApp(
    SOLID_INIT,
    'solid',
    ['vite-plugin-solid'],
    {
      'vite.config.ts': viteConfig("import solid from 'vite-plugin-solid'", 'solid()'),
      'src/main.tsx':
        "import { render } from 'solid-js/web'\n\nimport { App } from './App'\n\nrender(() => <App />, document.getElementById('root')!)\n",
    },
    (snippet) => ({ path: 'src/App.tsx', contents: jsxComponent(snippet) }),
  ),
  angular: frameworkApp(
    ANGULAR_INIT,
    'angular',
    ['@analogjs/vite-plugin-angular', '@angular/build', '@angular/compiler-cli', 'typescript'],
    {
      'vite.config.ts': viteConfig(
        "import angular from '@analogjs/vite-plugin-angular'",
        "angular({ tsconfig: './tsconfig.json', jit: false })",
      ),
      'src/main.ts':
        "import { provideZonelessChangeDetection } from '@angular/core'\nimport { bootstrapApplication } from '@angular/platform-browser'\n\nimport { App } from './app'\n\nbootstrapApplication(App, { providers: [provideZonelessChangeDetection()] }).catch(\n  (error: unknown) => console.error(error),\n)\n",
    },
    (snippet) => ({
      path: 'src/app.ts',
      contents: `import { Component } from '@angular/core'\n${snippet}\nexport class App {\n  save(): void {}\n}\n`,
    }),
  ),
}

/** The web targets whose steps add Polymorph to an app with a build: each writes a Vite config. */
const FOLLOWED = TARGETS.filter((target) =>
  target.add.some((step) => /^\/\/ vite\.config\.ts$/m.test(step.code)),
)

/** A snippet's files: each block that starts with a `// <path>` line, by its path. */
function blocks(code: string): { path: string; body: string }[] {
  const found: { path: string; body: string }[] = []
  for (const line of code.split('\n')) {
    const header = /^\/\/ ([\w./-]+\.[a-z]+)$/.exec(line)
    if (header) found.push({ path: header[1] as string, body: '' })
    else if (found.length > 0) (found.at(-1) as { body: string }).body += `${line}\n`
  }
  return found.map((block) => ({ ...block, body: `${block.body.trim()}\n` }))
}

/** The repository file a `curl` line of the theme step downloads, at this release. */
const RELEASE_FILES = `${SITE.repository.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/v${RELEASE}/`

/**
 * Does what one step says, in `app`. Returns the commands it runs with the published tools,
 * which the tests run once the app is installed.
 */
function follow(app: string, existing: ExistingApp, step: Snippet): string[][] {
  if (step.language === 'bash') {
    const tools: string[][] = []
    for (const line of step.code.split('\n')) {
      const mkdir = /^mkdir -p (\S+)$/.exec(line)
      const curl = /^curl -fsSLo (\S+) (\S+)$/.exec(line)
      if (mkdir) mkdirSync(resolve(app, mkdir[1] as string), { recursive: true })
      else if (curl) {
        const url = curl[2] as string
        expect(url.startsWith(RELEASE_FILES), url).toBe(true)
        const source = resolve(ROOT, url.slice(RELEASE_FILES.length))
        expect(existsSync(source), url).toBe(true)
        copyFileSync(source, resolve(app, curl[1] as string))
      } else if (line.startsWith(`${TOOLS} `)) tools.push(line.slice(TOOLS.length + 1).split(' '))
      else
        throw new Error(
          `the install page's step "${step.title}" runs ${line}, which this test does not follow`,
        )
    }
    return tools
  }

  const files = blocks(step.code)
  if (files.length === 0) {
    const component = existing.component(step.code)
    write(app, component.path, component.contents)
    return []
  }
  for (const { path, body } of files) {
    if (path === 'package.json') {
      const manifest = JSON.parse(read(app, path)) as Record<string, Record<string, string>>
      const added = JSON.parse(`{${body}}`) as Record<string, Record<string, string>>
      for (const [field, entries] of Object.entries(added)) {
        manifest[field] = { ...manifest[field], ...entries }
      }
      write(app, path, `${JSON.stringify(manifest, null, 2)}\n`)
    } else if (path.startsWith('vite.config.')) {
      // The page gives the whole config, the app's own plugin included, so it takes the place
      // of the template's.
      write(app, path, body)
    } else if (existsSync(resolve(app, path))) {
      // An entry or a declaration file the app has: the page's lines go first, because the
      // theme loads before anything renders and a reference directive leads its file.
      write(app, path, `${body}\n${read(app, path)}`)
    } else {
      throw new Error(
        `the install page's step "${step.title}" writes into ${path}, which the app does not have`,
      )
    }
  }
  return []
}

let parent: string
const apps: Record<string, string> = {}
const tools: Record<string, string[][]> = {}

/**
 * Following the steps reads no `dist`, so it runs before the locks. The builds then run under
 * their locks, taken in the order every other holder takes them (`starters.test.ts`,
 * `init.test.ts`), and each is held until the apps have copied its `dist`.
 */
beforeAll(async () => {
  parent = mkdtempSync(resolve(tmpdir(), 'polymorph-install-page-'))
  for (const target of FOLLOWED) {
    const existing = EXISTING[target.value]
    if (existing === undefined) continue
    const app = resolve(parent, `existing-${target.value}`)
    apps[target.value] = app
    write(
      app,
      'package.json',
      `${JSON.stringify(
        {
          name: `existing-${target.value}`,
          private: true,
          type: 'module',
          dependencies: existing.dependencies,
          devDependencies: existing.devDependencies,
        },
        null,
        2,
      )}\n`,
    )
    for (const [path, contents] of Object.entries(existing.files)) write(app, path, contents)
    tools[target.value] = target.add.flatMap((step) => follow(app, existing, step))
  }

  const releases: (() => void)[] = []
  try {
    for (const lock of [
      lockAngularDist,
      lockAngularUiDist,
      lockSolidUiDist,
      lockSolidDist,
      lockVueDist,
      lockVueUiDist,
      lockSvelteDist,
      lockSvelteUiDist,
      lockEngineDist,
      lockReactDist,
      lockRulesDist,
      lockReactUiDist,
    ]) {
      releases.push(await lock('apps/docs/src/reference/install-steps.test.ts'))
    }
    // The engine first, whose declarations the Angular packages compile against, then each
    // foundation before the vocabulary that imports it.
    for (const build of [
      buildEngine,
      buildRules,
      buildReact,
      buildReactUi,
      buildAngular,
      buildAngularUi,
      buildSolid,
      buildSolidUi,
      buildVue,
      buildVueUi,
      buildSvelte,
      buildSvelteUi,
    ]) {
      build()
    }
    for (const [value, app] of Object.entries(apps)) {
      installNodeModules(app, 'declared', EXISTING[value]?.from ?? [])
    }
  } finally {
    for (const release of releases.reverse()) release()
  }
}, 1_200_000)

afterAll(() => {
  if (parent) rmSync(parent, { recursive: true, force: true })
})

describe('the install page', () => {
  it('follows every web framework that has a build', () => {
    expect(FOLLOWED.map((target) => target.value).sort()).toEqual(Object.keys(EXISTING).sort())
  })
})

describe.each(Object.keys(EXISTING))('the install page’s steps for an existing %s app', (value) => {
  const inApp = (command: string, args: string[]) => runIn(apps[value] as string, command, args)

  it('give a command that passes the red rules over the app', () => {
    expect(tools[value]?.length).toBeGreaterThan(0)
    for (const args of tools[value] ?? []) {
      const result = inApp(process.execPath, [BIN, ...args])
      expect(result.code, result.output).toBe(0)
    }
  }, 120_000)

  it('build, with the theme and its fonts', () => {
    const result = inApp('npx', ['vite', 'build', '--logLevel', 'warn'])
    expect(result.code, result.output).toBe(0)
    const assets = resolve(apps[value] as string, 'dist/assets')
    const css = readdirSync(assets)
      .filter((file) => file.endsWith('.css'))
      .map((file) => read(assets, file))
      .join('\n')
    // The theme's body font reached the build: the plugin's module imported its package.
    expect(css).toMatch(/font-family:\s*["']?Geist Variable/)
  }, 300_000)
})
