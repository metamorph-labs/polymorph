#!/usr/bin/env node
/**
 * `pnpm size` measures what a consumer ships.
 *
 * It builds each fixture app in `scripts/size/` as a consumer's Vite would:
 * against the published builds (each package's `dist/`, so run
 * `pnpm build:packages` first), minified for production. A Solid fixture
 * (`solid-*`) is built the way a Vite application with Solid's plugin is
 * built: the Solid packages resolve by their `solid` export condition, to the
 * source they ship in `dist/source/`, and the plugin compiles its JSX. An
 * Angular fixture (`angular-*`) is linked as the Angular CLI links an
 * application: Angular's linker turns the partial declarations the Angular
 * packages ship into definitions. It reports the
 * gzipped JavaScript and CSS, their incremental cost over the framework's
 * floor, and the number of files the page requests. With `--why` it also
 * attributes the JavaScript to the packages it came from.
 *
 * An elements fixture (`elements-*.html`) is a page with no build, so it is
 * not built: it is measured from the files `pnpm build:packages` writes into
 * `packages/elements-ui/dist/cdn/`, as a browser fetches them. Its scripts
 * and each module they import, each `poly-*` tag's chunk the loader imports
 * for the tags the page writes, the chunks the page's agent setting
 * (`<html data-agent>`) fetches at load, for a `<poly-screen>` the chunk it
 * imports and the chunk of each member its document names, and the
 * stylesheets it links, each file gzipped on its own, as each is a request of
 * its own.
 *
 * `scripts/size/budgets.json` holds a ceiling per fixture, and a fixture over
 * its ceiling fails the run. The ceilings catch a heavy dependency reaching
 * production code. Each carries headroom above what its fixture measures
 * (`scripts/size/headroom.mjs`), so an ordinary change does not fail it. With
 * `--rebase` the run writes every measured fixture's ceilings from its size by
 * that rule. A ceiling that rises needs `--reason "<why>"`, which the file keeps
 * on the fixture, and a rise of more than a tenth needs the fixture named; a
 * rise without them fails the run and writes nothing.
 *
 * A fixture also fails when it ships the agent bridge (`@polymorph/engine/agent`)
 * without importing it, and when it imports it and the bridge's marker is not
 * found, because then the first check would read nothing.
 *
 * Three more checks fail a fixture whatever its size. Its stylesheet states a
 * rule twice: a recipe that composes from another reached the page with the
 * other's rules written into it. Its JavaScript holds the prose that describes
 * a motion pattern: the motion data reached the page whole. It draws nothing
 * that animates (`STILL`) and its JavaScript holds the motion engine.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import { svelte } from '@sveltejs/vite-plugin-svelte'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { build } from 'vite'
import solid from 'vite-plugin-solid'

import { polymorphTheme } from '../packages/engine/dist/vite.js'
import { statements } from '../packages/recipes/build/composed-once.mjs'
import { angularLinker, resolveFromVocabulary } from '../packages/angular-ui/scripts/linker.mjs'
import { rebased } from './size/headroom.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = resolve(ROOT, 'scripts/size')
const why = process.argv.includes('--why')
/**
 * With `--modules`, `--why` also lists a bundled fixture's largest modules, each by its path:
 * its bytes in the minified bundle and its share of the gzipped size.
 */
const modules = process.argv.includes('--modules')
/**
 * With `--emit=<dir>`, each bundled fixture named is also written to `<dir>/<fixture>/` as a
 * page a server can serve: its files and an `index.html` that loads them. The static-page check
 * opens the icon fixtures that way (`scripts/gate-no-build.mjs`).
 */
const emit = process.argv.find((arg) => arg.startsWith('--emit='))?.slice('--emit='.length)
const rebase = process.argv.includes('--rebase')
const reasonAt = process.argv.indexOf('--reason')
const only = process.argv
  .slice(2)
  .filter((arg, index) => !arg.startsWith('--') && index + 2 !== reasonAt + 1)
const budgets = JSON.parse(readFileSync(resolve(FIXTURES, 'budgets.json'), 'utf8'))
for (const [fixture, budget] of Object.entries(budgets)) {
  if (!Number.isInteger(budget.requests) || budget.requests < 1) {
    throw new Error(`size: ${fixture} has no positive request ceiling`)
  }
  if (budget.floor === undefined && budget.incremental !== undefined) {
    throw new Error(`size: ${fixture} has an incremental ceiling but no floor`)
  }
  if (
    budget.floor !== undefined &&
    (!Number.isInteger(budget.incremental?.js) || !Number.isInteger(budget.incremental?.css))
  ) {
    throw new Error(`size: ${fixture} has a floor but no incremental byte ceilings`)
  }
}

const dist = (path) => resolve(ROOT, 'packages', path)

/** React from the vocabulary's own install: the fixtures are apps with no package.json. */
const fromVocabulary = createRequire(dist('react-ui/package.json'))
const packageDir = (name) => realpathSync(dirname(fromVocabulary.resolve(`${name}/package.json`)))

/**
 * A Solid package's entry points as its `solid` export condition resolves
 * them, which Solid's Vite plugin puts first: `publishConfig.exports`, the map
 * a registry install gets, read at the `solid` condition, or the plain target
 * for a stylesheet.
 */
function solidCondition(name) {
  const manifest = JSON.parse(readFileSync(dist(`${name}/package.json`), 'utf8'))
  return Object.entries(manifest.publishConfig.exports).map(([subpath, target]) => ({
    // A pattern (`./controls/*`) maps what its `*` matches into its target's `*`.
    find: new RegExp(
      `^@polymorph/${name}${subpath.slice(1).replaceAll('.', '\\.').replace('*', '(.+)')}$`,
    ),
    replacement: dist(
      `${name}/${(typeof target === 'string' ? target : target.solid).replace('*', '$1')}`,
    ),
  }))
}

/** Vue from the Vue vocabulary's install, for the same reason. */
const fromVueVocabulary = createRequire(dist('vue-ui/package.json'))
const vueDir = realpathSync(dirname(fromVueVocabulary.resolve('vue/package.json')))

/** The published entry points, resolved to the builds a registry install would get. */
const alias = [
  { find: /^@polymorph\/engine$/, replacement: dist('engine/dist/index.js') },
  {
    find: /^@polymorph\/engine\/(motion|runtime|vite|qr|charts|markdown|rich-text|rich-text-editor|agent)$/,
    replacement: dist('engine/dist/$1.js'),
  },
  { find: /^@polymorph\/react$/, replacement: dist('react/dist/index.js') },
  { find: /^@polymorph\/react\/screen$/, replacement: dist('react/dist/screen.js') },
  { find: /^@polymorph\/react\/motion$/, replacement: dist('react/dist/motion.js') },
  { find: /^@polymorph\/react\/style\.css$/, replacement: dist('react/dist/react.css') },
  { find: /^@polymorph\/react-ui$/, replacement: dist('react-ui/dist/index.js') },
  { find: /^@polymorph\/react-ui\/screen$/, replacement: dist('react-ui/dist/screen.js') },
  {
    find: /^@polymorph\/react-ui\/(galleries|identity|identity-signup)$/,
    replacement: dist('react-ui/dist/$1.js'),
  },
  { find: /^@polymorph\/screen$/, replacement: dist('screen/dist/index.js') },
  {
    find: /^@polymorph\/screen\/(check|partial|walk|vocabulary|select|card)$/,
    replacement: dist('screen/dist/$1.js'),
  },
  {
    find: /^@polymorph\/screen\/vocabulary\/(.+)$/,
    replacement: dist('screen/dist/vocabulary/$1.js'),
  },
  { find: /^@polymorph\/vue$/, replacement: dist('vue/dist/index.js') },
  { find: /^@polymorph\/vue\/motion$/, replacement: dist('vue/dist/motion.js') },
  { find: /^@polymorph\/vue\/style\.css$/, replacement: dist('vue/dist/vue.css') },
  { find: /^@polymorph\/vue-ui$/, replacement: dist('vue-ui/dist/index.js') },
  // Svelte's packages ship their components as source, which the fixture's own Svelte compiles.
  { find: /^@polymorph\/svelte$/, replacement: dist('svelte/dist/index.js') },
  { find: /^@polymorph\/svelte\/motion$/, replacement: dist('svelte/dist/motion/index.js') },
  { find: /^@polymorph\/svelte-ui$/, replacement: dist('svelte-ui/dist/index.js') },
  // Solid's packages resolve to the source they ship, which the fixture's own Solid compiles.
  ...solidCondition('solid'),
  ...solidCondition('solid-ui'),
  // Angular's packages ship partial declarations, which the fixture's build links.
  {
    find: /^@polymorph\/angular$/,
    replacement: dist('angular/dist/fesm2022/polymorph-angular.mjs'),
  },
  {
    find: /^@polymorph\/angular\/motion$/,
    replacement: dist('angular/dist/fesm2022/polymorph-angular-motion.mjs'),
  },
  {
    find: /^@polymorph\/angular-ui$/,
    replacement: dist('angular-ui/dist/fesm2022/polymorph-angular-ui.mjs'),
  },
  // Angular from the Angular vocabulary's install, as Vue is from Vue's.
  ...['core', 'common', 'platform-browser'].map((name) => ({
    find: new RegExp(`^@angular/${name}$`),
    replacement: resolveFromVocabulary(`@angular/${name}`),
  })),
  // The runtime build Vue's bundler entry points at, without the template compiler.
  { find: /^vue$/, replacement: `${vueDir}/dist/vue.runtime.esm-bundler.js` },
  { find: /^react-dom(\/.*)?$/, replacement: `${packageDir('react-dom')}$1` },
  { find: /^react(\/.*)?$/, replacement: `${packageDir('react')}$1` },
]

/** Writes a bundled fixture's files to `dir`, with a page that loads its stylesheets and its entry. */
function written(dir, files) {
  for (const file of files) {
    const path = resolve(dir, file.fileName)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, file.type === 'chunk' ? file.code : file.source)
  }
  const sheets = files.filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
  const entries = files.filter((file) => file.type === 'chunk' && file.isEntry)
  writeFileSync(
    resolve(dir, 'index.html'),
    '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>A built page</title>' +
      sheets.map((file) => `<link rel="stylesheet" href="/${file.fileName}" />`).join('') +
      '</head><body><div id="root"></div>' +
      entries.map((file) => `<script type="module" src="/${file.fileName}"></script>`).join('') +
      '</body></html>\n',
  )
}

/** A fixture's entry: `<name>.tsx`, or `<name>.ts` for a fixture with no JSX. */
const fixtureFile = (fixture) => {
  const tsx = resolve(FIXTURES, `${fixture}.tsx`)
  return existsSync(tsx) ? tsx : resolve(FIXTURES, `${fixture}.ts`)
}

/**
 * The framework plugins a fixture's application has. Solid's plugin compiles
 * every JSX file Solid's way, so a Solid fixture is built with it alone; the
 * others with React's, Vue's and Svelte's.
 */
const frameworks = (fixture) =>
  fixture.startsWith('solid-')
    ? [solid()]
    : fixture.startsWith('angular-')
      ? [angularLinker()]
      : [
          react(),
          // Vue's compile-time flags, as a Vue application's build sets them.
          vue(),
          // Svelte's compiler, for the Svelte packages' components, as a Svelte application's build has it.
          svelte({ configFile: false }),
        ]

async function bundle(fixture, minify, sourcemap = false) {
  const output = await build({
    configFile: false,
    root: FIXTURES,
    logLevel: 'silent',
    mode: 'production',
    plugins: [
      ...frameworks(fixture),
      // The theme compiled at build time, as an application configures it.
      polymorphTheme({
        systems: ['../../design/systems/plain.json'],
        palettes: ['../../design/palettes/neutral.json'],
        fonts: false,
      }),
    ],
    resolve: { alias, dedupe: ['react', 'react-dom'] },
    build: {
      write: false,
      minify,
      sourcemap: sourcemap ? 'hidden' : false,
      cssCodeSplit: false,
      modulePreload: false,
      // A React fixture is TSX; a Vue fixture renders with `h` and is plain TypeScript.
      rollupOptions: { input: fixtureFile(fixture) },
    },
  })
  const files = (Array.isArray(output) ? output : [output]).flatMap((result) => result.output)
  // What the page fetches as it loads: its entry and every chunk that imports statically from
  // there. A chunk only a dynamic import names is fetched when the page asks, and is not counted.
  const byName = new Map(
    files.filter((file) => file.type === 'chunk').map((file) => [file.fileName, file]),
  )
  const loaded = new Set()
  const reach = (chunk) => {
    if (chunk === undefined || loaded.has(chunk)) return
    loaded.add(chunk)
    for (const name of chunk.imports) reach(byName.get(name))
  }
  for (const chunk of byName.values()) if (chunk.isEntry) reach(chunk)
  const js = [...loaded].map((file) => file.code).join('\n')
  const css = files
    .filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
    .map((file) => String(file.source))
    .join('\n')
  return { js, css, chunks: [...loaded], files }
}

/**
 * A string only the agent bridge's runtime holds, which a minifier keeps: the
 * name of the event a step dispatches (`AGENT_CHANGE_EVENT`), which every
 * bridge carries, with or without its tools. The engine's root holds the
 * registry the bridge reads, which every member registers with, and none of
 * the bridge, so a fixture that does not import the bridge holds no such name.
 */
const BRIDGE_MARKER = 'polymorph:agentchange'

/**
 * A string only the run-time screen's renderer holds, which a minifier keeps:
 * the event `<poly-screen>` dispatches for an action. `polymorph.js` imports
 * the renderer's chunk the first time a `<poly-screen>` connects, so a page
 * that writes one fetches it, and a page that does not fetches none of it.
 */
const SCREEN_MARKER = /["'`]poly-action["'`]/

/**
 * Strings only the run-time screen's other chunks hold: the validator's ("did
 * you mean") and the card's ("# Writing a screen"), which `polymorph.js`
 * imports when a page checks a document or calls `loadScreen`. None of them is
 * the agent setting's.
 */
const SCREEN_CODE = /["'`]poly-action["'`]|did you mean|# Writing a screen/

/** A component's tag, as `@polymorph/elements` names it: `Table.Row` is `poly-table-row`. */
const tagOf = (component) =>
  `poly-${component
    .replace('.', '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()}`

/** Every component a document in a page's `<script type="application/json">` names. */
function documentComponents(page) {
  const found = []
  const visit = (value) => {
    if (Array.isArray(value)) value.forEach(visit)
    else if (typeof value === 'object' && value !== null) {
      if (typeof value.component === 'string') found.push(value.component)
      Object.values(value).forEach(visit)
    }
  }
  for (const match of page.matchAll(
    /<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    visit(JSON.parse(match[1]).root)
  }
  return found
}

/** Every member an explicit `<poly-screen members>` allowlist admits. */
function allowedScreenMembers(page) {
  const screens = [...page.matchAll(/<poly-screen\b([^>]*)>/g)]
  const found = new Set()
  for (const screen of screens) {
    const match = /\bmembers="([^"]*)"/.exec(screen[1])
    if (match === null) return null
    const value = match[1].trim()
    const names = value.startsWith('[') ? JSON.parse(value) : value.split(/\s+/)
    for (const name of names) if (typeof name === 'string' && name !== '') found.add(name)
  }
  return found
}

/** A page with no build's agent setting, `<html data-agent>`, or `null` without one. */
const agentSetting = (page) => /<html\b[^>]*\bdata-agent="([^"]*)"/.exec(page)?.[1] ?? null

/**
 * Whether a fixture's page holds the bridge by its own choice. A bundled fixture does when its
 * source imports it. A page with no build does when it loads `polymorph-all.js`, which holds the
 * bridge with every member, as it holds every member a page does not use, and when its agent
 * setting is `eager`. `polymorph.js` keeps the bridge in a chunk a page fetches when it calls
 * `loadAgentBridge` or a tool, so a page that loads it with no setting, or with `on-call`, and
 * makes no call holds none.
 */
const importsBridge = (fixture) => {
  if (!fixture.startsWith('elements-'))
    return /['"]@polymorph\/engine\/agent['"]/.test(readFileSync(fixtureFile(fixture), 'utf8'))
  const page = readFileSync(resolve(FIXTURES, `${fixture}.html`), 'utf8')
  return /\bsrc="polymorph\/polymorph-all\.js"/.test(page) || agentSetting(page) === 'eager'
}

/**
 * A string only the motion values hold, which a minifier keeps: a binding's name. A page that
 * holds it holds the motion engine, which reads the values.
 */
const MOTION_MARKER = 'dialog.scrim'

/**
 * A string only the prose of `design/motion/motion.json` holds, which a minifier keeps: a key of
 * a pattern's description. The engine's build writes the values without it
 * (`packages/engine/motion-runtime-data.ts`).
 */
const MOTION_PROSE = 'scaleFromFormula'

/**
 * A string only one house drawing holds, which a minifier keeps: part of the `delivery` role's
 * truck, a role no fixture names. The engine's Vite plugin keeps in a page's glyph table the roles
 * the page's modules name (`packages/engine/src/icon/named.ts`), so no fixture built with it
 * loads this drawing. An Angular application is built without the plugin, and a page with no
 * build fetches a table for whatever its markup names, so those hold it.
 */
const UNDRAWN_GLYPH = 'M19 18h2a1 1 0 0 0 1-1v-3.65'
const holdsEveryGlyph = (fixture) =>
  fixture.startsWith('angular-') || isElements(fixture) || fixture === 'runtime-screen-selective'

/**
 * The fixtures that draw nothing that animates: a Button, or a page of its own. None ships the
 * motion engine. On a page with no build that depends on which chunk holds the engine, because
 * every page fetches the chunk the elements share.
 */
const STILL = new Set([
  'react-floor',
  'vue-floor',
  'solid-floor',
  'angular-floor',
  'elements-floor',
  'button',
  'vue-button',
  'svelte-floor',
  'svelte-hand',
  'svelte-button',
  'solid-button',
  'angular-button',
  'elements-button',
  'elements-agent',
])

/** The rules a stylesheet states more than once, each once. */
function repeated(css) {
  const seen = new Set()
  const twice = new Set()
  for (const statement of statements(css)) {
    if (seen.has(statement)) twice.add(statement)
    seen.add(statement)
  }
  return [...twice]
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`
const gzip = (text) => gzipSync(text, { level: 9 }).length

/* -------------------------------------------------------------------------- */
/* Elements fixtures: a page with no build                                     */
/* -------------------------------------------------------------------------- */

const CDN = dist('elements-ui/dist/cdn')
const isElements = (fixture) => fixture.startsWith('elements-')

/** Every file under `dir`, by its path relative to it, with its text. */
function filesOf(dir, root = dir, out = new Map()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) filesOf(path, root, out)
    else out.set(relative(root, path), readFileSync(path, 'utf8'))
  }
  return out
}

/**
 * The no-build files built again without minifying, in memory, with the
 * vocabulary's own build, so `--why` can read each module's region markers.
 */
async function rawCdn() {
  const config = dist('elements-ui/vite.build.config.ts')
  const files = new Map()
  for (const mode of ['cdn', 'cdn-all']) {
    const output = await build({
      configFile: config,
      configLoader: 'runner',
      root: dist('elements-ui'),
      mode,
      logLevel: 'silent',
      build: { write: false, rollupOptions: { output: { minify: false } } },
    })
    for (const result of Array.isArray(output) ? output : [output]) {
      for (const file of result.output) {
        if (file.type === 'chunk') files.set(file.fileName, file.code)
        else if (/\.(css|js)$/.test(file.fileName)) files.set(file.fileName, String(file.source))
      }
    }
  }
  return files
}

/**
 * What a browser fetches for an elements fixture from `files` (the no-build
 * directory's files, by path): each script the page names and every module
 * it imports, each chunk the loader imports for a `poly-*` tag the page
 * writes and what that imports, the chunks its agent setting fetches at load
 * and what they import, and each stylesheet it links. The setting's chunks
 * are the script's other dynamic imports: with `on-call` each that holds no
 * bridge, and with `eager` the bridge's as well.
 */
function fetched(fixture, files) {
  const page = readFileSync(resolve(FIXTURES, `${fixture}.html`), 'utf8')
  const named = (pattern) => [...page.matchAll(pattern)].map((match) => match[1])
  const scripts = named(/<script\b[^>]*\bsrc="polymorph\/([^"]+)"/g)
  const sheets = named(/<link rel="stylesheet" href="polymorph\/([^"]+)"/g)
  const tags = new Set(named(/<(poly-[a-z-]+)/g))
  // A `<poly-screen>` draws the members its document names, each loaded as its element renders.
  const screens = tags.has('poly-screen')
  if (screens) for (const component of documentComponents(page)) tags.add(tagOf(component))
  const screenMembers = screens ? allowedScreenMembers(page) : new Set()
  const js = new Set()
  const text = (file) => {
    const found = files.get(file)
    if (found === undefined)
      throw new Error(`size: ${fixture} fetches ${file}, which the build did not write`)
    return found
  }
  const reach = (file) => {
    if (js.has(file)) return
    js.add(file)
    for (const match of text(file).matchAll(
      /(?:^|[;}\s])(?:import|export)\s*(?:[^'"`();]*?from\s*)?["'`](\.[^"'`]+)["'`]/g,
    )) {
      reach(posix.join(posix.dirname(file), match[1]))
    }
  }
  const setting = agentSetting(page)
  /** Whether a chunk the script imports is the run-time screen's: it, or a chunk it imports, holds its code. */
  const screenCode = (chunk, seen = new Set()) => {
    if (seen.has(chunk)) return false
    seen.add(chunk)
    if (SCREEN_CODE.test(text(chunk))) return true
    return [
      ...text(chunk).matchAll(
        /(?:^|[;}\s])(?:import|export)\s*(?:[^'"`();]*?from\s*)?["'`](\.[^"'`]+)["'`]/g,
      ),
    ].some((match) => screenCode(posix.join(posix.dirname(chunk), match[1]), seen))
  }
  for (const script of scripts) {
    reach(script)
    // The loader's table: each tag's chunk, imported the first time one of its elements renders.
    const table = new Map()
    for (const match of text(script).matchAll(
      /"(poly-[a-z0-9-]+)":\s*\(\)\s*=>\s*import\(["'`](\.\/[^"'`]+)["'`]\)/g,
    )) {
      table.set(match[1], match[2])
    }
    const entries = new Set(
      [...table.values()].map((specifier) => posix.join(posix.dirname(script), specifier)),
    )
    // The chunks the script, or a module it imports statically, imports on demand. The loader's
    // own code is in a chunk beside the script, so the imports are read from both.
    const loaded = new Set()
    const onDemand = (file) => {
      if (loaded.has(file)) return []
      loaded.add(file)
      const found = [...text(file).matchAll(/\bimport\(["'`](\.\/[^"'`]+)["'`]\)/g)].map((match) =>
        posix.join(posix.dirname(file), match[1]),
      )
      for (const match of text(file).matchAll(
        /(?:^|[;}\s])(?:import|export)\s*(?:[^'"`();]*?from\s*)?["'`](\.[^"'`]+)["'`]/g,
      )) {
        found.push(...onDemand(posix.join(posix.dirname(file), match[1])))
      }
      return found
    }
    const demanded = [...new Set(onDemand(script))].filter((chunk) => !entries.has(chunk))
    for (const tag of tags) {
      const specifier = table.get(tag)
      if (specifier === undefined) continue
      const root = posix.join(posix.dirname(script), specifier)
      reach(root)
      // A definition root starts the member it renders. The member root names its complete
      // static closure directly; later dynamic imports remain conditional.
      for (const match of text(root).matchAll(/\bimport\(["'`](\.[^"'`]+)["'`]\)/g)) {
        reach(posix.join(posix.dirname(root), match[1]))
      }
    }
    // The renderer's chunk, which the first `<poly-screen>` to connect imports, and what it imports.
    if (screens) {
      for (const chunk of demanded) {
        if (SCREEN_MARKER.test(text(chunk))) reach(chunk)
      }
      // The renderer statically reaches the generated metadata loader. It dynamically imports one
      // fragment per allowed member, so count exactly the allowlist the page gives it.
      for (const file of [...js]) {
        if (screenMembers === null) {
          for (const match of text(file).matchAll(
            /\bimport\(["'`](\.\/vocabulary-[^"'`]+)["'`]\)/g,
          )) {
            reach(posix.join(posix.dirname(file), match[1]))
          }
          continue
        }
        for (const match of text(file).matchAll(
          /(?:^|[,{}])(?:"([A-Z][A-Za-z0-9.]*)"|([A-Z][A-Za-z0-9.]*)):\s*\(\)\s*=>\s*import\(["'`](\.\/[^"'`]+)["'`]\)/g,
        )) {
          const member = match[1] ?? match[2]
          if (screenMembers.has(member)) reach(posix.join(posix.dirname(file), match[3]))
        }
      }
    }
    if (setting !== 'on-call' && setting !== 'eager') continue
    for (const chunk of demanded) {
      if (screenCode(chunk)) continue
      if (setting === 'eager' || !text(chunk).includes(BRIDGE_MARKER)) reach(chunk)
    }
  }
  // A page that links the base stylesheet fetches each stylesheet its chunks name as they load.
  const css = new Set(sheets)
  if (!sheets.includes('polymorph.css')) {
    for (const file of js) {
      const calls = [
        ...text(file).matchAll(/__polySheets\((\[[^\]]*\])/g),
        ...text(file).matchAll(
          /Symbol\.for\(["'`]polymorph\.preloadSheets["'`]\)\]\?\.\((\[[^\]]*\]),import\.meta\.url\)/g,
        ),
      ]
      for (const call of calls) {
        for (const sheet of JSON.parse(call[1])) css.add(posix.join(posix.dirname(file), sheet))
      }
    }
  }
  return { js: [...js].sort(), css: [...css] }
}

/** An elements fixture's gzipped sizes, each file on its own, from the built no-build files. */
function measureElements(fixture) {
  if (!existsSync(resolve(CDN, 'polymorph.js'))) {
    throw new Error('size: packages/elements-ui/dist/cdn is not built — run `pnpm build:packages`')
  }
  const files = filesOf(CDN)
  const { js, css } = fetched(fixture, files)
  const sum = (list) => list.reduce((total, file) => total + gzip(files.get(file)), 0)
  return {
    js: sum(js),
    css: sum(css),
    requests: js.length + css.length,
    files: { js, css },
    all: files,
  }
}

/** Which package a region of the unminified no-build files belongs to. */
function elementsOwner(path) {
  const store = /node_modules\/\.pnpm\/[^/]+\/node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)
  if (store) return store[1]
  // Paths are relative to the directory the build ran in: the repository or the vocabulary.
  const workspace = /^(?:\.\.\/|packages\/)([^/]+)\//.exec(path)
  if (workspace) return `@polymorph/${workspace[1]}`
  if (/^(\.\.\/\.\.\/)?design\//.test(path)) return 'design/'
  return '@polymorph/elements-ui'
}

/** Which package a `//#region <path>` marker belongs to. */
function owner(path) {
  const store = /node_modules\/\.pnpm\/[^/]+\/node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)
  if (store) return store[1]
  const direct = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)
  if (direct) return direct[1]
  const workspace = /packages\/([^/]+)\/dist\/(packages\/([^/]+)\/)?/.exec(path)
  if (workspace)
    return workspace[3]
      ? `@polymorph/${workspace[1]} (bundled ${workspace[3]})`
      : `@polymorph/${workspace[1]}`
  return 'app'
}

/** A module's path as `--modules` prints it: from its package's name, or from `packages/`. */
const shortPath = (path) =>
  path.replace(/^.*node_modules\/(?!.*node_modules\/)/, '').replace(/^.*\/packages\//, '')

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** One segment of a source map's `mappings`, decoded: its base64 VLQ numbers. */
function vlq(segment) {
  const numbers = []
  let value = 0
  let shift = 0
  for (const char of segment) {
    const digit = BASE64.indexOf(char)
    value += (digit & 31) << shift
    if (digit & 32) {
      shift += 5
      continue
    }
    numbers.push(value & 1 ? -(value >> 1) : value >> 1)
    value = 0
    shift = 0
  }
  return numbers
}

/**
 * The bytes of a minified chunk each source module wrote, read from the
 * chunk's source map: every character belongs to the source of the mapping
 * segment that covers it.
 */
function minifiedBySource(code, map) {
  const sizes = new Map()
  const add = (name, bytes) => sizes.set(name, (sizes.get(name) ?? 0) + bytes)
  const lines = code.split('\n')
  let source = 0
  map.mappings.split(';').forEach((line, index) => {
    const length = (lines[index] ?? '').length + 1
    let column = 0
    let from = 0
    let current = 'unmapped'
    for (const segment of line === '' ? [] : line.split(',')) {
      const numbers = vlq(segment)
      column += numbers[0]
      add(current, column - from)
      from = column
      if (numbers.length > 1) {
        source += numbers[1]
        current = map.sources[source] ?? 'unmapped'
      } else current = 'unmapped'
    }
    add(current, length - from)
  })
  return sizes
}

function attribute(js) {
  const sizes = new Map()
  let current = 'runtime'
  for (const line of js.split('\n')) {
    const region = /^\/\/#region (.+)$/.exec(line)
    if (region) {
      current = owner(region[1])
      continue
    }
    if (line.startsWith('//#endregion')) continue
    sizes.set(current, (sizes.get(current) ?? 0) + line.length + 1)
  }
  return [...sizes].sort((a, b) => b[1] - a[1])
}

const selected = Object.keys(budgets).filter((name) => only.length === 0 || only.includes(name))
// A named fixture also measures its floor, so an incremental result never depends on an earlier
// run. Floors appear first even when their entries sit later in the file.
const fixtures = [
  ...new Set(selected.flatMap((name) => [budgets[name].floor, name]).filter(Boolean)),
]
let over = 0
const measuredSizes = {}

for (const fixture of fixtures) {
  const measured = isElements(fixture) ? measureElements(fixture) : null
  const built = measured === null ? await bundle(fixture, true) : null
  if (emit !== undefined && built !== null) written(resolve(emit, fixture), built.files)
  const size =
    built === null
      ? { js: measured.js, css: measured.css, requests: measured.requests }
      : {
          js: gzip(built.js),
          css: gzip(built.css),
          requests:
            built.chunks.length +
            built.files.filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
              .length,
        }
  const budget = budgets[fixture]
  const floor = budget.floor === undefined ? undefined : measuredSizes[budget.floor]
  if (budget.floor !== undefined && floor === undefined) {
    throw new Error(`size: ${fixture}'s floor ${budget.floor} was not measured first`)
  }
  const incremental =
    floor === undefined ? undefined : { js: size.js - floor.js, css: size.css - floor.css }
  const bridged = importsBridge(fixture)
  // The JavaScript the page runs: the bundle, or each file a page with no build fetches.
  const js = built?.js ?? measured.files.js.map((file) => measured.all.get(file)).join('\n')
  const marked = js.includes(BRIDGE_MARKER)
  // Each stylesheet the page loads: the bundle's one, or each file a page with no build links.
  const sheets = built ? [built.css] : measured.files.css.map((file) => measured.all.get(file))
  const twice = sheets.flatMap(repeated)
  const prose = js.includes(MOTION_PROSE)
  const moves = STILL.has(fixture) && js.includes(MOTION_MARKER)
  const undrawn = !holdsEveryGlyph(fixture) && js.includes(UNDRAWN_GLYPH)
  measuredSizes[fixture] = size
  const heavy = size.js > budget.js * 1024 || size.css > budget.css * 1024
  const heavyIncrement =
    incremental !== undefined &&
    (incremental.js > budget.incremental.js * 1024 ||
      incremental.css > budget.incremental.css * 1024)
  const manyRequests = size.requests > budget.requests
  const fails =
    ((heavy || heavyIncrement || manyRequests) && !rebase) ||
    marked !== bridged ||
    twice.length > 0 ||
    prose ||
    moves ||
    undrawn
  if (fails) over += 1
  console.log(
    `${fails ? '✗' : '✓'} ${basename(fixture).padEnd(24)} js ${kb(size.js).padStart(9)} / ${budget.js} kB` +
      `   css ${kb(size.css).padStart(8)} / ${budget.css} kB` +
      `   requests ${String(size.requests).padStart(2)} / ${budget.requests}` +
      (incremental === undefined
        ? ''
        : `   over ${budget.floor}: js ${kb(incremental.js)} / ${budget.incremental.js} kB` +
          ` css ${kb(incremental.css)} / ${budget.incremental.css} kB`),
  )
  if (marked && !bridged) {
    console.error(`    ships the agent bridge, and neither imports it nor loads polymorph-all.js`)
  }
  if (twice.length > 0) {
    console.error(
      `    states ${twice.length} rule(s) twice in a stylesheet, the first: ${twice[0].slice(0, 80)}`,
    )
  }
  if (prose) {
    console.error(`    ships the motion patterns' prose (${MOTION_PROSE}), which no page reads`)
  }
  if (undrawn) {
    console.error(`    ships the drawing of an icon role it never names (delivery)`)
  }
  if (moves) {
    console.error(`    draws nothing that animates, and ships the motion engine (${MOTION_MARKER})`)
  }
  if (bridged && !marked) {
    console.error(
      `    imports the agent bridge, and holds no ${BRIDGE_MARKER}: the marker no longer marks it`,
    )
  }

  if (why && measured !== null) {
    // Each file the page fetches, then the packages the unminified build attributes them to.
    for (const file of [...measured.files.js, ...measured.files.css]) {
      console.log(`    ${file.padEnd(42)} ${kb(gzip(measured.all.get(file))).padStart(9)} gz`)
    }
    const raw = await rawCdn()
    const { js } = fetched(fixture, raw)
    const sizes = new Map()
    let total = 0
    for (const file of js) {
      let current = '@polymorph/elements-ui'
      for (const line of raw.get(file).split('\n')) {
        const region = /^\/\/#region (.+)$/.exec(line)
        if (region) current = elementsOwner(region[1])
        else if (line.startsWith('//#endregion')) current = '@polymorph/elements-ui'
        else {
          sizes.set(current, (sizes.get(current) ?? 0) + line.length + 1)
          total += line.length + 1
        }
      }
    }
    for (const [name, bytes] of [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
      console.log(
        `    ${name.padEnd(42)} ${((bytes / total) * 100).toFixed(1).padStart(5)}%  ${kb(bytes)} raw`,
      )
    }
  } else if (why) {
    const raw = await bundle(fixture, false)
    const total = raw.js.length
    for (const [name, bytes] of attribute(raw.js).slice(0, 12)) {
      console.log(
        `    ${name.padEnd(42)} ${((bytes / total) * 100).toFixed(1).padStart(5)}%  ${kb(bytes)} raw`,
      )
    }
    if (modules) {
      const mapped = await bundle(fixture, true, true)
      const sizes = new Map()
      for (const chunk of mapped.chunks) {
        for (const [name, bytes] of minifiedBySource(chunk.code, chunk.map)) {
          sizes.set(name, (sizes.get(name) ?? 0) + bytes)
        }
      }
      // A module's share of the gzipped file is estimated from its share of the minified one.
      const scale = gzip(mapped.js) / mapped.js.length
      for (const [name, bytes] of [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 60)) {
        console.log(
          `      ${kb(bytes).padStart(9)} min ${kb(bytes * scale).padStart(8)} ~gz  ${shortPath(name)}`,
        )
      }
    }
  }
}

if (rebase) {
  const reason = reasonAt === -1 ? '' : (process.argv[reasonAt + 1] ?? '')
  const result = rebased(budgets, measuredSizes, { reason, named: only })
  for (const rise of result.rises) {
    console.log(`size: ${rise.fixture} ${rise.kind} ceiling ${rise.from} → ${rise.to} kB`)
  }
  if (result.faults.length > 0) {
    for (const fault of result.faults) console.error(`size: ${fault}`)
    console.error('size: budgets.json is unchanged')
    process.exit(1)
  }
  writeFileSync(resolve(FIXTURES, 'budgets.json'), `${JSON.stringify(result.budgets, null, 2)}\n`)
}

if (over > 0) {
  console.error(
    `size: ${over} fixture(s) over budget or failing a check above — see scripts/size/budgets.json and scripts/size/README.md`,
  )
  process.exit(1)
}
