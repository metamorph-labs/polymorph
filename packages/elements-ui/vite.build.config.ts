import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, relative } from 'node:path/posix'
import { fileURLToPath } from 'node:url'

import { defineConfig, type Plugin, type UserConfig } from 'vite'
import solid from 'vite-plugin-solid'

import { motionRuntimeData } from '../engine/motion-runtime-data'
import { admitTheme, prepaintScript, type ModePreference } from '../theme/src/index'
import { dedupeStylesheet } from './dedupe-stylesheet'
import { reachThroughPlugin } from './reach-through'

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url))

/** The no-build files' directory, inside `dist/`. */
const CDN = 'dist/cdn'

const ELEMENTS_UI_SRC = path('./src/')
const SOLID_UI_SRC = path('../solid-ui/src/')
const RECIPES_SRC = path('../recipes/src/')

/**
 * What the build a bundler reads compiles in: each Solid member an element
 * renders, and its recipe. The Solid vocabulary's own build compiles the
 * recipes as every renderer reads them, and an element needs them through the
 * reach-through transform, so the elements compile the members and their
 * recipes themselves. Every other bare specifier is external, as in the other
 * vocabularies' builds: the elements foundation, the Solid foundation (one
 * module, whose slot conventions the bridge and the members share), Solid and
 * Zag resolve from the consumer's install.
 */
const compiledIn = (id: string): boolean =>
  id.startsWith('@polymorph/solid-ui/') || id.startsWith('@polymorph/recipes/')
const externalPackages = (id: string): boolean =>
  !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('\0') && !compiledIn(id)

/**
 * A module's path in `dist/`, without its extension: the vocabulary's own at
 * its source path, a Solid member under `solid/`, a recipe under `recipes/`.
 */
function moduleOutput(file: string | null | undefined): string | null {
  if (file?.startsWith(ELEMENTS_UI_SRC))
    return file.slice(ELEMENTS_UI_SRC.length).replace(/\.tsx?$/, '')
  if (file?.startsWith(SOLID_UI_SRC))
    return `solid/${file.slice(SOLID_UI_SRC.length).replace(/\.tsx?$/, '')}`
  if (file?.startsWith(RECIPES_SRC))
    return `recipes/${file.slice(RECIPES_SRC.length).replace(/\.css$/, '')}`
  return null
}

/** Each built module imports the CSS its source module imported, so a member brings its own styles. */
function injectCssImports(): Plugin {
  return {
    name: 'polymorph:inject-css-imports',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        const css = chunk.viteMetadata?.importedCss
        if (!css || css.size === 0) continue
        const from = dirname(chunk.fileName)
        const imports = [...css]
          .map((file) => {
            const relativePath = relative(from, file)
            return `import '${relativePath.startsWith('.') ? relativePath : `./${relativePath}`}';`
          })
          .join('\n')
        chunk.code = `${imports}\n${chunk.code}`
      }
    },
  }
}

/**
 * Each element's module imports the foundation before its Solid member, as
 * its source does, so a bundler that orders stylesheets by import puts the
 * base layer, the host rule and the rules for an element not yet rendered
 * before the member's recipe. The bundler hoists a compiled module's import
 * above an external one, so the foundation's import is moved back first.
 */
function foundationFirst(): Plugin {
  const FOUNDATION = /^import\s*\{[^}]*\}\s*from\s*"@polymorph\/elements";\n/m
  return {
    name: 'polymorph:foundation-first',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || !chunk.facadeModuleId?.startsWith(ELEMENTS_UI_SRC)) continue
        const foundation = FOUNDATION.exec(chunk.code)
        if (foundation === null) continue
        chunk.code = `${foundation[0]}${chunk.code.replace(foundation[0], '')}`
      }
    },
  }
}

/** A catalogue document under `design/`. */
const designDocument = (file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(path(`../../design/${file}`), 'utf8')) as Record<string, unknown>

/**
 * Each house pairing's theme sheet (`themes/<system>.css`): every system in
 * `design/systems/` with the palette it names as its default, admitted by the
 * engine as `polymorph theme emit` admits one. A palette that names a
 * more-contrast partner is admitted with it. An unlawful pairing fails the
 * build with the law's own sentences.
 */
function themeSheets(): Map<string, string> {
  const sheets = new Map<string, string>()
  const systems = readdirSync(path('../../design/systems'))
    .filter((name) => name.endsWith('.json'))
    .sort()
  for (const file of systems) {
    const system = designDocument(`systems/${file}`)
    const name = file.replace(/\.json$/, '')
    const paletteName = String(system['defaultPalette'])
    const palette = designDocument(`palettes/${paletteName}.json`)
    const partner = palette['moreContrast']
    const admission = admitTheme({
      system,
      palette,
      moreContrast:
        typeof partner === 'string' ? designDocument(`palettes/${partner}.json`) : undefined,
    })
    if (!admission.lawful || admission.css === undefined) {
      const faults = admission.faults.map((fault) => `${fault.law}: ${fault.message}`)
      throw new Error(
        `elements: ${name} × ${paletteName} does not admit:\n  ${faults.join('\n  ')}`,
      )
    }
    sheets.set(
      name,
      `/* polymorph — the ${name} system with its ${paletteName} palette, for a page with no build. ` +
        '`<html data-system data-palette>` chooses the pairing a page wears. */\n' +
        admission.css,
    )
  }
  return sheets
}

/**
 * The files of a page with no build that are not modules: a theme sheet per
 * house pairing, and the prepaint script, which a page runs as a classic
 * script first in `<head>` so a stored mode, system or palette applies before
 * the first paint.
 */
function noBuildAssets(): Plugin {
  return {
    name: 'polymorph:no-build-assets',
    apply: 'build',
    generateBundle() {
      for (const [system, css] of themeSheets()) {
        this.emitFile({ type: 'asset', fileName: `themes/${system}.css`, source: css })
      }
      this.emitFile({ type: 'asset', fileName: 'prepaint.js', source: `${noBuildPrepaint()}\n` })
    },
  }
}

/**
 * Each house system whose `defaultMode` is `light` or `dark`, sorted by name.
 * It is the map `prepaint.js` carries and the map both scripts hand the theme
 * runtime's `hydrateMode` (`src/cdn/house-modes.ts`), so the mode the
 * pre-paint script applies is the preference a ModeSwitch shows. Every other
 * house system follows the device, and neither map names it.
 */
function noBuildModes(): Record<string, 'light' | 'dark'> {
  const modes = readdirSync(path('../../design/systems'))
    .filter((name) => name.endsWith('.json'))
    .flatMap((file) => {
      const system = designDocument(`systems/${file}`)
      const mode = system['defaultMode'] as ModePreference
      return mode === 'light' || mode === 'dark' ? [[String(system['name']), mode] as const] : []
    })
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return Object.fromEntries(modes)
}

/**
 * The prepaint script of a page with no build, built with each house system's
 * default mode, so a page that wears a system that opens dark is dark from
 * the first paint. The page names its pairing on `<html>`, where the script
 * reads it, so it needs no fallback system.
 */
function noBuildPrepaint(): string {
  return prepaintScript({ modes: noBuildModes() })
}

/**
 * Writes each repeated rule of `polymorph.css` once (`dedupe-stylesheet.ts`).
 * It runs after the bundler has minified the stylesheet, so two copies of a
 * rule have the same text.
 */
function dedupedStylesheet(): Plugin {
  return {
    name: 'polymorph:deduped-stylesheet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const [name, output] of Object.entries(bundle)) {
        if (output.type !== 'asset' || !name.endsWith('.css')) continue
        output.source = dedupeStylesheet(String(output.source))
      }
    },
  }
}

/** Every class name a stylesheet declares. */
const classNames = (css: string): Set<string> =>
  new Set([...css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((match) => match[1] as string))

/**
 * `polymorph-all.js` is built after `polymorph.js` and ships no stylesheet of
 * its own: a page links `polymorph.css` with either script. So the build
 * checks that the stylesheet it would have written declares no class
 * `polymorph.css` lacks, which holds as long as both builds name each recipe's
 * classes alike, and drops it.
 */
function sharedStylesheet(): Plugin {
  return {
    name: 'polymorph:shared-stylesheet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const shared = classNames(readFileSync(path(`${CDN}/polymorph.css`), 'utf8'))
      for (const [name, output] of Object.entries(bundle)) {
        if (output.type !== 'asset' || !name.endsWith('.css')) continue
        const missing = [...classNames(String(output.source))].filter((name) => !shared.has(name))
        if (missing.length > 0) {
          throw new Error(
            `elements: polymorph-all.js reads classes polymorph.css does not declare: ${missing.slice(0, 10).join(', ')}`,
          )
        }
        delete bundle[name]
      }
    },
  }
}

/** The module the build writes as `chunks/sheets.js` (`src/cdn/sheets.ts`). */
const SHEETS = path('./src/cdn/sheets.ts')

/** The loaders table, which names the module each tag's chunk is built from (`src/loaders.ts`). */
const LOADERS_FILE = path('./src/loaders.ts')

/** The file in `dist/cdn/` that names each tag's stylesheets, which the prerenderer links. */
const SHEET_MANIFEST = 'sheets.json'

/** The page-global stylesheet preloader that `polymorph.js` installs for its member chunks. */
const SHEET_PRELOAD = 'polymorph.preloadSheets'

/**
 * Each tag of the loaders table, with the specifier its loader imports. `pnpm shells` writes the
 * table, one `'poly-tag': () => import('specifier')` a line.
 */
function loaderSpecifiers(): [string, string][] {
  const source = readFileSync(LOADERS_FILE, 'utf8')
  return [...source.matchAll(/'(poly-[a-z0-9-]+)': \(\) => import\('([^']+)'\)/g)].map((match) => [
    match[1] as string,
    match[2] as string,
  ])
}

/**
 * Starts a no-build member's Solid module from its definition chunk instead
 * of making the browser discover the whole member graph through static
 * imports. `chunkSheets` starts the member's complete stylesheet set beside
 * this import, and `flatDynamicEntries` makes the imported member name every
 * static dependency directly.
 */
function lazyNoBuildMembers(): Plugin {
  const memberImport =
    /^import\s+([A-Z][A-Za-z0-9]*)(?:,\s*\{\s*type\s+([A-Z][A-Za-z0-9]*Props)\s*\})?\s+from\s+['"](@polymorph\/solid-ui\/[^'"]+)['"];?$/m
  return {
    name: 'polymorph:lazy-no-build-members',
    apply: 'build',
    transform(code, id) {
      if (!id.startsWith(ELEMENTS_UI_SRC) || !/\/[A-Z][A-Za-z0-9]*\.ts$/.test(id)) return
      const match = memberImport.exec(code)
      if (match === null) return
      const [statement, component, props, specifier] = match as unknown as [
        string,
        string,
        string | undefined,
        string,
      ]
      const typeImport = props === undefined ? '' : `import type { ${props} } from '${specifier}'\n`
      const loading = `${component}Module`
      const withoutImport = code.replace(
        statement,
        `${typeImport}const ${loading} = import('${specifier}')`,
      )
      const call = `define(definition, ${component}`
      if (!withoutImport.includes(call)) {
        this.error(`elements: ${id} imports ${component}, but does not define it`)
      }
      return withoutImport.replace(call, `define(definition, (await ${loading}).default`)
    },
  }
}

/** The stylesheet a page links when each chunk loads its own recipes. */
const BASE_SHEET = 'polymorph-base.css'

/** The custom property `polymorph.css` declares, which `loadSheets` reads (`src/cdn/sheets.ts`). */
const WHOLE_SHEET = ':root{--poly-recipes:all}'

/**
 * A stylesheet per chunk, for a page that links `polymorph-base.css`.
 *
 * With the stylesheet split, the bundler writes the entry's own CSS (the base
 * layer, the host rule and the rules for an element that has not rendered) as
 * one file and each chunk's recipes as another. This plugin names the entry's
 * file `polymorph-base.css` and writes, at the top of every other chunk that
 * has stylesheets, a call that loads them and waits (`src/cdn/sheets.ts`), so
 * the chunk's elements render with their recipes applied.
 *
 * It also writes `sheets.json`: for each tag, the stylesheets its definition
 * chunk, its member import and every static dependency load, in the order they
 * apply, as paths in `dist/cdn/`. The definition chunk starts that full set in
 * parallel with the member import, before the member graph evaluates. Each
 * member chunk still waits for its own sheets, so a failed sheet and a module
 * loaded without `polymorph.js` keep their existing behaviour.
 *
 * A chunk a module imports runs before it, so the list is the chunks'
 * stylesheets depth first, each chunk's after the chunks it imports.
 * The prerenderer links them in a page it renders those tags into, and a
 * server that places a prerendered fragment in a page links them itself. The
 * build fails on a tag whose chunk it cannot find and on a file it did not
 * write.
 */
function chunkSheets(): Plugin {
  let sheets = ''
  /** Each tag's module, as the loaders table imports it. */
  const modules = new Map<string, string>()
  return {
    name: 'polymorph:chunk-sheets',
    apply: 'build',
    enforce: 'post',
    buildStart() {
      sheets = this.emitFile({ type: 'chunk', id: SHEETS, fileName: 'chunks/sheets.js' })
    },
    async buildEnd() {
      const specifiers = loaderSpecifiers()
      if (specifiers.length === 0) this.error(`elements: ${LOADERS_FILE} names no loader`)
      for (const [tag, specifier] of specifiers) {
        const resolved = await this.resolve(specifier, LOADERS_FILE)
        if (resolved === null)
          this.error(
            `elements: the loader of <${tag}> imports ${specifier}, which does not resolve`,
          )
        modules.set(tag, resolved.id)
      }
    },
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((output) => output.type === 'chunk')
      const entry = bundle['polymorph.js']
      if (entry?.type !== 'chunk') this.error('elements: the build wrote no polymorph.js chunk')
      // What every page loads at once: `polymorph.js` and the chunks it imports statically.
      const bootstrap = new Set<string>()
      const bootstrapCss = new Set<string>()
      const collectBootstrap = (chunk: (typeof chunks)[number]) => {
        if (bootstrap.has(chunk.fileName)) return
        bootstrap.add(chunk.fileName)
        for (const css of chunk.viteMetadata?.importedCss ?? []) bootstrapCss.add(css)
        for (const imported of chunk.imports) {
          const next = bundle[imported]
          if (next?.type === 'chunk') collectBootstrap(next)
        }
      }
      collectBootstrap(entry)
      // Their one stylesheet is the base one, which the page links itself.
      if (bootstrapCss.size !== 1)
        this.error(`elements: polymorph.js has ${bootstrapCss.size} stylesheets`)
      const baseFile = [...bootstrapCss][0] as string
      const base = bundle[baseFile]
      if (base?.type !== 'asset') this.error(`elements: ${baseFile} is not in the build`)
      delete bundle[baseFile]
      this.emitFile({ type: 'asset', fileName: BASE_SHEET, source: base.source })
      const holding = (id: string) =>
        chunks.find((chunk) => chunk.facadeModuleId === id) ??
        chunks.find((chunk) => chunk.moduleIds.includes(id))
      /** The stylesheets `chunk` and the chunks it imports load, each chunk's after its imports'. */
      const sheetsOf = (chunk: (typeof chunks)[number], seen: Set<string>, out: string[]) => {
        if (seen.has(chunk.fileName)) return
        seen.add(chunk.fileName)
        for (const imported of chunk.imports) {
          const next = bundle[imported]
          if (next?.type === 'chunk') sheetsOf(next, seen, out)
        }
        // The entry's stylesheet is the base one, which the page links itself.
        if (bootstrap.has(chunk.fileName)) return
        for (const css of chunk.viteMetadata?.importedCss ?? []) {
          if (css !== baseFile) out.push(css)
        }
      }
      /** A tag's definition chunk and the one member import this build gives it. */
      const tagSheets = (chunk: (typeof chunks)[number]): string[] => {
        const out: string[] = []
        const seen = new Set<string>()
        sheetsOf(chunk, seen, out)
        for (const imported of chunk.dynamicImports) {
          const member = bundle[imported]
          if (member?.type === 'chunk') sheetsOf(member, seen, out)
        }
        return out
      }
      const manifest = [...modules]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([tag, id]) => {
          const chunk = holding(id)
          if (chunk === undefined) this.error(`elements: no chunk holds <${tag}>'s module ${id}`)
          const out = tagSheets(chunk)
          for (const file of out) {
            if (bundle[file]?.type !== 'asset')
              this.error(`elements: <${tag}> names ${file}, which the build did not write`)
          }
          return [tag, out, chunk] as const
        })
      this.emitFile({
        type: 'asset',
        fileName: SHEET_MANIFEST,
        source: `{\n${manifest.map(([tag, out]) => `  ${JSON.stringify(tag)}: ${JSON.stringify(out)}`).join(',\n')}\n}\n`,
      })
      const helper = this.getFileName(sheets)
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        const css = [...(chunk.viteMetadata?.importedCss ?? [])].filter((file) => file !== baseFile)
        if (css.length === 0) continue
        const from = dirname(chunk.fileName)
        const near = (file: string) => {
          const to = relative(from, file)
          return to.startsWith('.') ? to : `./${to}`
        }
        chunk.code =
          `import{loadSheets as __polySheets}from${JSON.stringify(near(helper))};` +
          `await __polySheets(${JSON.stringify(css.map(near))},import.meta.url);\n${chunk.code}`
        if (!chunk.imports.includes(helper)) chunk.imports.unshift(helper)
      }
      entry.code =
        `const __polySheetPreload=Symbol.for(${JSON.stringify(SHEET_PRELOAD)});` +
        'globalThis[__polySheetPreload]??=(files,from)=>{' +
        `if(getComputedStyle(document.documentElement).getPropertyValue("--poly-recipes").trim()==="all")return;` +
        'const linked=new Set([...document.querySelectorAll(\'link[rel~="stylesheet" i]\')].map(link=>link.href));' +
        'for(const file of files){const href=new URL(file,from).href;if(linked.has(href))continue;' +
        'linked.add(href);const link=document.createElement("link");link.rel="stylesheet";link.href=href;' +
        'link.addEventListener("error",()=>console.error(`polymorph: could not load ${href}, so its members render without their styles`),{once:true});' +
        'document.head.append(link)}};\n' +
        entry.code
      const preloaded = new Set<string>()
      for (const [, css, chunk] of manifest) {
        if (css.length === 0 || preloaded.has(chunk.fileName)) continue
        preloaded.add(chunk.fileName)
        const from = dirname(chunk.fileName)
        const near = (file: string) => {
          const to = relative(from, file)
          return to.startsWith('.') ? to : `./${to}`
        }
        chunk.code =
          `globalThis[Symbol.for(${JSON.stringify(SHEET_PRELOAD)})]?.(${JSON.stringify(css.map(near))},import.meta.url);\n` +
          chunk.code
      }
    },
  }
}

/**
 * Makes every entry and dynamic-entry chunk name its complete static module
 * closure directly. The browser can then request that closure in one
 * discovery round instead of finding another request after each response.
 * Empty imports are appended, so the graph's evaluation order is unchanged.
 */
function flatDynamicEntries(): Plugin {
  return {
    name: 'polymorph:flat-dynamic-entries',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const chunks = new Map(
        Object.values(bundle)
          .filter((output) => output.type === 'chunk')
          .map((chunk) => [chunk.fileName, chunk]),
      )
      const entry = chunks.get('polymorph.js')
      if (entry === undefined) this.error('elements: the build wrote no polymorph.js chunk')
      const bootstrap = new Set<string>()
      const collect = (file: string, seen: Set<string>, out: string[]) => {
        if (seen.has(file)) return
        seen.add(file)
        const chunk = chunks.get(file)
        if (chunk === undefined) return
        for (const imported of chunk.imports) {
          collect(imported, seen, out)
          out.push(imported)
        }
      }
      collect(entry.fileName, bootstrap, [])
      for (const chunk of chunks.values()) {
        if (!chunk.isEntry && !chunk.isDynamicEntry) continue
        const closure: string[] = []
        collect(chunk.fileName, new Set(), closure)
        const direct = new Set(chunk.imports)
        const known = chunk.isEntry ? new Set<string>() : bootstrap
        const extra = [
          ...new Set(
            closure.filter(
              (file) => file !== chunk.fileName && !direct.has(file) && !known.has(file),
            ),
          ),
        ]
        if (extra.length === 0) continue
        const from = dirname(chunk.fileName)
        chunk.code += extra
          .map((file) => {
            const to = relative(from, file)
            return `\nimport ${JSON.stringify(to.startsWith('.') ? to : `./${to}`)};`
          })
          .join('')
        // Keep the bundle graph truthful for later output hooks and tooling. The imports above
        // are real module dependencies even though Rollup did not render them from source.
        chunk.imports.push(...extra)
      }
    },
  }
}

/**
 * `polymorph.css` alone: every recipe in one stylesheet, as a build with the
 * stylesheet in one file writes it, with the custom property that tells a
 * chunk its recipes are already on the page. The scripts of this build are the
 * `cdn` mode's without their stylesheet calls, so they are dropped.
 */
function wholeStylesheet(): Plugin {
  return {
    name: 'polymorph:whole-stylesheet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const [name, output] of Object.entries(bundle)) {
        if (output.type === 'asset' && name === 'polymorph.css') {
          output.source = `${String(output.source)}${WHOLE_SHEET}\n`
        } else delete bundle[name]
      }
    },
  }
}

/**
 * The no-build build: everything bundled, Solid and Zag included, from the
 * workspace's source, with the recipes through the reach-through transform
 * (`reach-through.ts`). Both scripts are built for the browsers the elements
 * support and minified.
 *
 * The source reads `process.env.NODE_ENV`, which an application's bundler
 * replaces and a library build leaves in place. No bundler reads these files
 * and a browser has no `process`, so this build replaces it. It says
 * `development`, which keeps the members' and the elements' warnings: nothing
 * lints a page written in HTML, so the console is where its author learns of
 * an attribute an element could not read.
 *
 * It also writes in `__PM_HOUSE_MODES__`, the house systems' default modes
 * (`noBuildModes`), which both scripts hand the theme runtime.
 */
function noBuild(form: 'split' | 'whole' | 'all'): UserConfig {
  const all = form === 'all'
  return {
    define: {
      'process.env.NODE_ENV': JSON.stringify('development'),
      __PM_HOUSE_MODES__: JSON.stringify(noBuildModes()),
    },
    plugins: [
      motionRuntimeData(),
      reachThroughPlugin(),
      ...(form === 'split' ? [lazyNoBuildMembers()] : []),
      solid({ hot: false }),
      ...(form === 'all'
        ? [sharedStylesheet()]
        : form === 'whole'
          ? [dedupedStylesheet(), wholeStylesheet()]
          : [noBuildAssets(), dedupedStylesheet(), chunkSheets(), flatDynamicEntries()]),
    ],
    resolve: { dedupe: ['solid-js'] },
    build: {
      outDir: CDN,
      emptyOutDir: form === 'split',
      cssCodeSplit: form === 'split',
      sourcemap: false,
      target: 'es2022',
      lib: {
        entry: all
          ? { 'polymorph-all': path('./src/cdn/polymorph-all.ts') }
          : { polymorph: path('./src/cdn/polymorph.ts') },
        formats: ['es'],
        cssFileName: 'polymorph',
      },
      rollupOptions: {
        output: {
          entryFileNames: '[name].js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          // A chunk's stylesheet sits beside it; the theme sheets and the prepaint script name themselves.
          ...(form === 'split' ? { assetFileNames: 'chunks/[name]-[hash][extname]' } : {}),
          // A library build keeps its whitespace and comments; a page fetches these files as they are.
          minify: true,
          ...(all ? { codeSplitting: false } : {}),
          // What `polymorph.js` imports statically from other packages is one chunk beside it. Left to the bundler,
          // each module the members share with it becomes a file of its own, some a few bytes
          // long, and every page requests all of them before it draws anything.
          ...(form === 'split'
            ? {
                codeSplitting: {
                  groups: [
                    {
                      name: 'runtime',
                      tags: ['$initial'],
                      // The vocabulary's own modules stay in `polymorph.js`: the table of tags
                      // and the functions a page imports from it.
                      test: (id: string) => !id.startsWith(ELEMENTS_UI_SRC),
                    },
                  ],
                },
              }
            : {}),
        },
      },
    },
  }
}

/** Every CSS module class a script names: `_button_17bu6_17`, alone or in a list that composes several. */
const moduleClasses = (code: string): Set<string> =>
  new Set(
    [...code.matchAll(/(?<![\w-])_[A-Za-z][\w-]*?_[\w-]{5}_\d+(?![\w-])/g)].map(([name]) => name),
  )

/**
 * Checks that the prerenderer names each recipe's classes as `polymorph-all.js`
 * names them, which holds as long as both builds read the recipes through the
 * same transform: a server writes the classes the browser writes, which
 * `polymorph.css` draws.
 */
function prerenderClasses(): Plugin {
  return {
    name: 'polymorph:prerender-classes',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const browser = moduleClasses(readFileSync(path(`${CDN}/polymorph-all.js`), 'utf8'))
      const named = new Set<string>()
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk') for (const name of moduleClasses(output.code)) named.add(name)
      }
      if (named.size === 0) throw new Error('elements: the prerenderer names no recipe class')
      const missing = [...named].filter((name) => !browser.has(name))
      if (missing.length > 0) {
        throw new Error(
          `elements: the prerenderer names classes polymorph-all.js does not: ${missing.slice(0, 10).join(', ')}`,
        )
      }
    },
  }
}

/**
 * `sheets.json` as the `--mode cdn` build wrote it, which the prerenderer
 * carries, so the stylesheets it links are the ones the no-build files of the
 * same build load.
 */
function sheetManifest(): string {
  const file = path(`${CDN}/${SHEET_MANIFEST}`)
  if (!existsSync(file)) {
    throw new Error(`elements: ${CDN}/${SHEET_MANIFEST} is missing; build --mode cdn first`)
  }
  return readFileSync(file, 'utf8')
}

/**
 * The prerenderer (`src/prerender/`): one module a server runs, which renders
 * each `poly-*` element of a page with no build into the page
 * (`polymorph prerender`). It reads the same definition modules a page loads,
 * with `@polymorph/elements` resolved to a stand-in whose `define` records
 * each definition and its Solid member (`src/prerender/foundation.ts`), and it
 * renders the members with Solid's server build. Everything is bundled, the
 * HTML parser included, so the tools package ships the one file. The recipes
 * are read through the reach-through transform, so a member names the classes
 * a browser names, which the build checks. It reads
 * `process.env.NODE_ENV` as `development`, as the no-build files do, so the
 * report carries the members' warnings. It carries `sheets.json`, which the
 * `--mode cdn` build writes, as `__PM_SHEETS__`. The elements vocabulary does
 * not publish it (`files`).
 */
function prerenderer(): UserConfig {
  return {
    define: {
      'process.env.NODE_ENV': JSON.stringify('development'),
      __PM_SHEETS__: sheetManifest(),
    },
    plugins: [
      reachThroughPlugin(),
      solid({ hot: false, ssr: true, solid: { hydratable: false } }),
      prerenderClasses(),
    ],
    resolve: {
      dedupe: ['solid-js'],
      alias: [
        { find: /^@polymorph\/elements$/, replacement: path('./src/prerender/foundation.ts') },
      ],
    },
    ssr: { noExternal: true },
    build: {
      ssr: path('./src/prerender/index.ts'),
      outDir: 'dist/prerender',
      emptyOutDir: true,
      sourcemap: false,
      target: 'node24',
      minify: true,
      rollupOptions: {
        output: { format: 'es', entryFileNames: 'prerender.js', codeSplitting: false },
      },
    },
  }
}

/**
 * The published build of the elements vocabulary: `pnpm --filter
 * @polymorph/elements-ui build`, in four modes.
 *
 * - The default mode writes the modules a bundler reads to `dist/`, one per
 *   source module: the index, which defines every element, each element's
 *   definition module, which defines that one, the definitions table, the
 *   loaders table and `screen/index.js` (run-time screens and `<poly-screen>`,
 *   whose renderer and validator are modules of their own it imports when
 *   first used), with each Solid member they render under `solid/` and its
 *   recipe, through the reach-through transform, under `recipes/`. Each
 *   module imports the stylesheet its source imported, so an element brings
 *   its member's recipe. The foundations, Solid and Zag are external.
 * - `--mode cdn` writes the files a page with no build loads to `dist/cdn/`:
 *   `polymorph.js`, which defines every tag and `<poly-screen>` and loads each
 *   member's chunk the first time one of its elements renders; the chunks,
 *   among them the run-time screen's renderer, validator and card, which
 *   `polymorph.js` imports only when a page draws or checks a screen;
 *   `polymorph-base.css`, which holds the base layer, the host rule and the
 *   rules for an element that has not rendered; beside each chunk that holds
 *   recipes, a stylesheet of them through the reach-through transform, which
 *   the chunk loads before its elements render (`src/cdn/sheets.ts`);
 *   `sheets.json`, each tag's stylesheets (`chunkSheets`); a theme sheet per
 *   house pairing (`themes/<system>.css`); and `prepaint.js`.
 * - `--mode cdn-css` adds `polymorph.css` to `dist/cdn/`: the base stylesheet,
 *   every recipe and Icon's stylesheet in one file, for a page that links it
 *   in place of `polymorph-base.css`. Its chunks then fetch no stylesheet.
 * - `--mode cdn-all` adds `polymorph-all.js`, every element in one file, to
 *   `dist/cdn/`.
 * - `--mode prerender` writes the prerenderer a server runs to
 *   `dist/prerender/prerender.js` (`prerenderer`), after `--mode cdn-all`,
 *   whose class names it checks its own against, and after `--mode cdn`,
 *   whose `sheets.json` it carries.
 */
export default defineConfig(({ mode }) => {
  if (mode === 'cdn') return noBuild('split')
  if (mode === 'cdn-css') return noBuild('whole')
  if (mode === 'cdn-all') return noBuild('all')
  if (mode === 'prerender') return prerenderer()
  return {
    plugins: [reachThroughPlugin(), solid({ hot: false }), injectCssImports(), foundationFirst()],
    resolve: { dedupe: ['solid-js'] },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      cssCodeSplit: true,
      sourcemap: true,
      lib: {
        entry: {
          index: path('./src/index.ts'),
          definitions: path('./src/definitions.ts'),
          loaders: path('./src/loaders.ts'),
          'screen/index': path('./src/screen/index.ts'),
        },
        formats: ['es'],
      },
      rollupOptions: {
        external: externalPackages,
        output: {
          preserveModules: true,
          preserveModulesRoot: path('./src'),
          entryFileNames: (chunk) => `${moduleOutput(chunk.facadeModuleId) ?? '_/[name]'}.js`,
          assetFileNames: (asset) => {
            const original = asset.originalFileNames[0]
            const recipe = original === undefined ? null : moduleOutput(path(original))
            const name = recipe === null ? (asset.names[0] ?? '[name][extname]') : `${recipe}.css`
            return name.replace(/\.module\.css$/, '.css')
          },
        },
      },
    },
  }
})
