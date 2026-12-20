import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { createJiti } from 'jiti'
import { defineConfig, type Plugin } from 'vite'

import type * as themeRuntime from '../../packages/theme/src/runtime.ts'

import { llmsPaths, readLlmsFiles } from './src/llms.ts'
import { sandboxedScreen } from './src/screen/serve.ts'

const src = (p: string) => fileURLToPath(new URL(p, import.meta.url))

/**
 * The mode `screen.build.mjs` builds the screen page in, alone and in memory, for the MCP tool
 * `render_screen` and the published tools. The page needs none of the files only the site's pages
 * carry, so a plugin that writes them is not applied in it.
 */
const SCREEN_MODE = 'screen'

// The theme's runtime is TypeScript whose imports name no file extension, which node cannot load
// as it is, so the config loads it through jiti, as the repository's scripts load their
// TypeScript.
const { prepaintScript } = await createJiti(import.meta.url).import<typeof themeRuntime>(
  src('../../packages/theme/src/runtime.ts'),
)

/**
 * Resolves the persisted theme and mode before first paint, so no unthemed flash shows. It is
 * built with each house system's default mode and the system a first visit opens in, as
 * `src/themes.ts` hands hydration the same, so a reader who has not chosen a mode sees the
 * system's from the first paint.
 */
function prepaintTheme(): Plugin {
  return {
    name: 'pm-prepaint-theme',
    transformIndexHtml() {
      return [{ tag: 'script', children: housePrepaint(), injectTo: 'head-prepend' }]
    },
  }
}

/** The pre-paint script for the systems in `design/systems/`, opening in `design/defaults.json`'s. */
function housePrepaint(): string {
  const dir = src('../../design/systems')
  const modes = readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const system = JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as {
        name: string
        defaultMode: 'light' | 'dark' | 'system'
      }
      return [system.name, system.defaultMode] as const
    })
  const defaults = JSON.parse(readFileSync(src('../../design/defaults.json'), 'utf8')) as {
    system: string
  }
  return prepaintScript({ modes: Object.fromEntries(modes), system: defaults.system })
}

/**
 * Serves `/llms.txt`, `/llms-full.txt`, `/system-card.md` and each guide's
 * markdown file, `/guides/<slug>.md` (`src/llms.ts`).
 *
 * They are built from `registry/registry.json`, `registry/system-card.md` and
 * `docs/` and never written to the source tree. The dev server builds
 * each one when it is requested, so it reflects the registry `predev` (or a
 * later `pnpm registry`) wrote. The build writes them into `dist/` beside the
 * pages, after `prebuild` has regenerated the registry. Their links are
 * absolute when `VITE_SITE_URL` names the site's address, as the pages'
 * canonical links are (`src/site.ts`).
 */
function llmsFiles(): Plugin {
  const root = src('../..')
  const paths = llmsPaths()
  let origin = ''
  return {
    name: 'pm-llms-files',
    apply: (_config, env) => env.mode !== SCREEN_MODE,
    configResolved(config) {
      origin = (config.env['VITE_SITE_URL'] as string | undefined)?.replace(/\/$/, '') ?? ''
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0] ?? ''
        // The paths are known without a read, so any other request, a guide's
        // text that the application imports from `docs/` among them, reads nothing.
        if (!paths.has(path)) return next()
        const file = readLlmsFiles(root, origin)[path]!
        response.setHeader('Content-Type', `${file.type}; charset=utf-8`)
        response.end(file.body)
      })
    },
    generateBundle() {
      for (const [path, file] of Object.entries(readLlmsFiles(root, origin))) {
        this.emitFile({ type: 'asset', fileName: path.slice(1), source: file.body })
      }
    },
  }
}

const COUNTS = 'virtual:polymorph-docs/counts'

/**
 * Serves the few facts the landing page states, read from the registry when the
 * site is built or served.
 *
 * The page shows two counts and offers the designed systems by name. Importing
 * the registry for them would send the whole catalogue to every first visit, so
 * they are counted here from `registry/registry.json`, which `predev` and
 * `prebuild` have just regenerated.
 */
function registryCounts(): Plugin {
  const file = src('../../registry/registry.json')
  const resolved = `\0${COUNTS}`
  return {
    name: 'pm-registry-counts',
    resolveId(id) {
      return id === COUNTS ? resolved : undefined
    },
    load(id) {
      if (id !== resolved) return undefined
      this.addWatchFile(file)
      const registry = JSON.parse(readFileSync(file, 'utf8')) as {
        components: { tier: string }[]
        theme: { systems: { name: string; kind: string }[] }
      }
      const designed = registry.theme.systems
        .filter((system) => system.kind === 'designed')
        .map((system) => system.name)
      const counts = {
        components: registry.components.length,
        pages: registry.components.filter((component) => component.tier === 'archetypes').length,
      }
      return [
        `export const COUNTS = ${JSON.stringify(counts)}`,
        `export const DESIGNED_SYSTEMS = ${JSON.stringify(designed)}`,
      ].join('\n')
    },
  }
}

/**
 * The docs site consumes `@polymorph/*` as workspace source, never a dist build. Its
 * content comes from the registry. `predev`/`prebuild` run the registry generator into
 * `/registry`, which is gitignored and never committed, and the pages import that JSON. The site
 * only reshapes the registry and computes nothing the registry does not hold. `llmsFiles` also
 * serves the system card and the rules page as plain text for agents.
 */
/**
 * Serves the demo applications to the development server, so the landing page runs them while
 * the site is being worked on.
 *
 * The built site holds each demo under `dist/demos/<app>/` (`scripts/site.mjs`). A development
 * server has no `dist`, so `pnpm site --dev-demos` builds the same files into `node_modules/.demos/`, outside the sources the lint and the laws walk, and
 * this plugin serves them at the same addresses and tells the page they are there
 * (`VITE_DEMOS`). Without the folder it does nothing, and the page shows the demos' pictures.
 * A demo is a built application here too: a change to an app shows after the next
 * `--dev-demos`.
 */
function devDemos(): Plugin {
  const root = src('node_modules/.demos')
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
  }
  return {
    name: 'pm-dev-demos',
    apply: 'serve',
    config() {
      return existsSync(root)
        ? { define: { 'import.meta.env.VITE_DEMOS': JSON.stringify('built') } }
        : {}
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURIComponent(request.url?.split('?')[0] ?? '')
        const [, at, app, ...rest] = path.split('/')
        if (at !== 'demos' || !app || rest.length === 0 || rest.includes('..')) return next()
        const home = join(root, app)
        if (!existsSync(join(home, 'index.html'))) return next()
        // A file of the app, or the app's own document for an address its router reads.
        const asked = join(home, ...rest)
        const file = extname(asked) !== '' && existsSync(asked) ? asked : join(home, 'index.html')
        response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
        response.end(readFileSync(file))
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), prepaintTheme(), llmsFiles(), registryCounts(), devDemos(), sandboxedScreen()],
  /**
   * Pre-scans the lazy pages and the other two documents. With a cold cache, the optimizer crawls
   * only `index.html`'s static graph, finds a lazy graph's dependencies after the page loads and
   * re-bundles under the open document. A document that spans a re-bundle can hold two copies of
   * React, and a `lazy()` whose thenable belongs to the other React's scheduler never resolves.
   * The pages glob covers only the routes directory. `frame.html` covers the specimen entry and
   * `screen.html` the screen page.
   */
  optimizeDeps: {
    entries: [
      'index.html',
      'frame.html',
      'screen.html',
      'src/pages/*.tsx',
      // Studio's engine worker, whose packages are bundled before the page asks for them.
      'src/studio/engine/worker.ts',
    ],
    // The worker imports Prettier's standalone build, its plugins and TypeScript on first use. A
    // dependency the optimizer finds only then reloads the page, so they are listed up front.
    include: [
      'prettier/standalone',
      'prettier/plugins/typescript',
      'prettier/plugins/estree',
      'prettier/plugins/html',
      'prettier/plugins/babel',
      'prettier/plugins/angular',
      'typescript',
    ],
  },
  // The engine worker loads code on demand, which only a module worker can split.
  worker: { format: 'es' },
  server: {
    // The second half of the same fix. A transform writes the optimizer's current browser hash
    // into every dependency import it rewrites, so files warmed together get the same hash, and no
    // document loads modules from both sides of a hash change.
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/frame.tsx',
        './src/screen/main.tsx',
        './src/pages/*.tsx',
      ],
    },
  },
  build: {
    /**
     * Vite's notice for a file over 500 kB, raised for two files that are each one piece. The
     * registry data is one JSON module, which the site's pages read. The galleries file holds
     * every member's states for the component pages. Splitting either into more files would not
     * reduce what a page loads. Both grow with the vocabulary, so the limit sits above the larger
     * with room for some growth, and a file past it is a reason to look again.
     */
    chunkSizeWarningLimit: 2_200,
    rolldownOptions: {
      /**
       * Three HTML entries. `index.html` is the docs application. `frame.html` is the fixture
       * specimen document that `FixtureFrame` embeds. The frame is a separate HTML entry, not an
       * app route, for two reasons. It must be its own browsing context: Radix portals resolve
       * against `globalThis.document`, so only a separate realm contains an open overlay's
       * modality. And booting `main.tsx` per specimen would load the whole site (shell, registry,
       * pages) into every frame.
       *
       * `screen.html` is the screen page: the document that draws one screen spec under a pairing
       * and measures it (`src/screen/main.tsx`), which the MCP tool `render_screen` loads. It is
       * a separate entry for the same two reasons, and because the tool loads it with no shell,
       * router or registry around the screen. `screen.build.mjs` builds that entry alone, in
       * memory, for the tool. It is listed here so that every build of the site compiles it too.
       */
      input: {
        main: src('./index.html'),
        frame: src('./frame.html'),
        screen: src('./screen.html'),
      },
    },
  },
  resolve: {
    // Forces a single copy of React. The aliases below load `@polymorph/*` as source, and pnpm
    // gives each package its own `node_modules/react` link. Both resolutions are valid, so a module
    // graph that uses both gets two copies of React, and the stuck `lazy()` above occurs.
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^@polymorph\/theme$/, replacement: src('../../packages/theme/src/index.ts') },
      { find: /^@polymorph\/react-ui$/, replacement: src('../../packages/react-ui/src/index.ts') },
      {
        find: /^@polymorph\/react-ui\/galleries$/,
        replacement: src('../../packages/react-ui/src/galleries.ts'),
      },
    ],
  },
})
