import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import {
  admitTheme,
  prepaintScript,
  prepaintScriptHash,
  type AdmittedFont,
  type ModePreference,
  type PrepaintOptions,
} from '@polymorph/theme'
import type { Plugin } from 'vite'

import { compileIcons, iconFaultLines, iconsModule, iconsTypes } from './icon/compile'
import {
  canNameRole,
  ELEMENTS_MODULE,
  glyphTable,
  keptToken,
  leftOutToken,
  SCREEN_MODULE,
  namedRoles,
  withDrawings,
} from './icon/named'
import { ICON_ROLES } from './icon/roles'

/** The modules of a chunk the bundler rendered, as `renderChunk` lists them. */
interface RenderedModules {
  modules: Readonly<Record<string, { renderedLength: number }>>
}

/** The chunk of the house drawings a build left out of a glyph table, by the table's number. */
const LEFT_OUT = 'virtual:polymorph/icons-left-out/'

/**
 * Every role's drawing in a glyph table module, read by running the module. It is data: a
 * foundation's table is the drawings themselves, or names it imports from the icon set's data
 * package, which `resolve` finds from the module. `null` where the module does not load.
 */
async function drawingsOf(
  code: string,
  resolve: (specifier: string) => Promise<string | null>,
): Promise<Record<string, unknown> | null> {
  try {
    const specifiers = [...code.matchAll(/\bfrom\s*(["'])([^"']+)\1/g)].map((match) => match[2])
    let module = code
    for (const specifier of new Set(specifiers)) {
      const file = await resolve(specifier as string)
      if (file === null) return null
      const url = pathToFileURL(file.replace(/\?.*$/, '')).href
      module = module.replaceAll(
        new RegExp(
          `(\\bfrom\\s*)(["'])${(specifier as string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\2`,
          'g',
        ),
        (_, from: string) => `${from}${JSON.stringify(url)}`,
      )
    }
    const loaded = (await import(
      /* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(module).toString('base64')}`
    )) as Record<string, unknown>
    const table = loaded['GLYPHS'] ?? loaded['ICON_MAP']
    return typeof table === 'object' && table !== null ? (table as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * `@polymorph/engine/vite`: themes compiled at build time.
 *
 * A pairing is data. The theme engine turns it into tokens: OKLCH ramps, roles,
 * and the contrast and coherence laws. That work belongs in the build, not in
 * every visitor's browser. This plugin runs the engine once at build time (and
 * on every edit in dev), and gives the application only CSS and a few hundred
 * bytes of attribute-setting runtime. The engine, `zod` and `culori` never reach
 * a production bundle.
 *
 * ```ts
 * // vite.config.ts
 * polymorphTheme({
 *   systems: ['design/system.json'],
 *   palettes: ['design/palette.json', 'design/night.json'],
 * })
 *
 * // main.ts — the stylesheet, the fonts, and hydration from storage
 * import 'virtual:polymorph/theme'
 * ```
 *
 * Every system paired with its own default palette goes into the main
 * stylesheet. Every other pairing compiles to its own small stylesheet, loaded
 * only when the app switches to it: `await ensurePairing(system, palette)`
 * before `setSystem` / `setPalette`. A pairing that fails a law fails the build,
 * and the error quotes the law's message.
 *
 * With `icons`, the brand's icon declaration compiles too
 * (`@polymorph/engine/icons`): the theme module imports `virtual:polymorph/icons`,
 * which registers the drawings before anything renders, and the plugin writes
 * `icons.d.ts` beside the declaration, which makes each of the brand's own names
 * an `IconRole`. A drawing that breaks `design/icons.md`'s rules fails the build,
 * and the error names the file and the fix.
 */

export interface PolymorphThemeOptions {
  /** Paths to the system documents the application can use, relative to the Vite root. */
  systems: readonly string[]
  /**
   * Paths to the palette documents. Each system's `defaultPalette` must be among them, and so
   * must each palette's `moreContrast` partner.
   */
  palettes: readonly string[]
  /**
   * The system used on a first visit. Defaults to the first of `systems`. A first visit opens in
   * the mode its system document names (`defaultMode`), and the plugin takes no mode of its own:
   * an application that wants a house system in another first mode lists a system document of
   * its own, the house one under its own `name` with that `defaultMode` (`docs/theming.md`).
   */
  defaultSystem?: string
  /**
   * Which pairings beyond each system's own default palette the application can switch
   * to: `'all'` (the default) compiles every system × palette, or list them.
   */
  pairings?: 'all' | readonly { system: string; palette: string }[]
  /** Import each pairing's font packages from the theme module. Default `true`. */
  fonts?: boolean
  /**
   * The name the reader's stored choice is kept under, for two applications served from one
   * origin. With `'cairn'`, hydration, the setters and the pre-paint script use `cairn:pm-system`
   * and the other keys under that name. A slug of lowercase letters, digits and hyphens. Without
   * it the keys are unnamed and shared by every application on the origin that names none.
   */
  storage?: string
  /**
   * The path of the brand's icon declaration, relative to the Vite root: a JSON document whose
   * `roles` replace the drawing of house roles and whose `icons` add names of the brand's own,
   * each the path of an SVG file beside it (`docs/consuming.md`, bringing your own icons).
   */
  icons?: string
  /**
   * Which house drawings a build puts in the page's glyph table. `'named'` (the default) keeps
   * the roles the application's modules name as strings and writes the others into a chunk the
   * page fetches the first time it draws one, so a role that arrives as data draws a moment
   * late. `'all'` keeps every drawing in the table, for an application that draws roles a server
   * sends. A server's build and the dev server always hold them all.
   */
  houseIcons?: 'named' | 'all'
}

const THEME = 'virtual:polymorph/theme'
const ICONS = 'virtual:polymorph/icons'
const THEME_CSS = 'virtual:polymorph/theme.css'
const PAIRING = 'virtual:polymorph/pairing/'

/*
 * Ids that Vite's CSS pipeline accepts: a path ending in `.css`, not a `\0` id.
 * The stylesheet is then extracted into the build's CSS instead of shipped as a
 * string.
 */
const THEME_CSS_ID = '/__polymorph/theme.css'
const PAIRING_CSS_ID = '/__polymorph/pairing/'
const THEME_ID = '\0polymorph:theme'
const PAIRING_ID = '\0polymorph:pairing:'
const ICONS_ID = '\0polymorph:icons'

interface Compiled {
  catalogue: {
    systems: Record<string, string>
    palettes: string[]
    modes: Record<string, ModePreference>
  }
  defaultSystem: string
  defaultPalette: string
  /** What the pre-paint script is built from. */
  prepaintOptions: PrepaintOptions
  prepaint: string
  eager: string
  others: Map<string, string>
  fonts: string[]
  files: string[]
}

const pairKey = (system: string, palette: string) => `${system}/${palette}`

function compile(root: string, options: PolymorphThemeOptions): Compiled {
  const read = (path: string) => {
    const file = resolve(root, path)
    return { file, json: JSON.parse(readFileSync(file, 'utf8')) as { name?: unknown } }
  }
  const systems = options.systems.map(read)
  const palettes = options.palettes.map(read)
  if (systems.length === 0) throw new Error('polymorph: `systems` names no system document')

  const faults: string[] = []
  const fonts = new Set<string>()
  const paletteByName = new Map(palettes.map(({ json }) => [String(json.name), json]))
  const admit = (system: unknown, palette: unknown) => {
    const label = `${String((system as { name?: unknown }).name)} × ${String((palette as { name?: unknown }).name)}`
    // A palette that names a more-contrast partner is admitted with it, so the
    // partner's colours ride in this pairing's own stylesheet under the media
    // query and need no second load.
    const partner = (palette as { moreContrast?: unknown }).moreContrast
    const moreContrast = typeof partner === 'string' ? paletteByName.get(partner) : undefined
    if (typeof partner === 'string' && moreContrast === undefined) {
      faults.push(`${label}: its more-contrast palette "${partner}" is not among \`palettes\``)
      return null
    }
    const admission = admitTheme({ system, palette, moreContrast })
    if (!admission.lawful) {
      for (const fault of admission.faults) faults.push(`${label} — ${fault.law}: ${fault.message}`)
      return null
    }
    admission.fonts.forEach((font: AdmittedFont) => fonts.add(font.package))
    return admission
  }

  const catalogue: Compiled['catalogue'] = {
    systems: {},
    palettes: [...paletteByName.keys()],
    modes: {},
  }
  const eager: string[] = []
  const others = new Map<string, string>()
  const wanted =
    options.pairings === undefined || options.pairings === 'all'
      ? null
      : new Set(options.pairings.map(({ system, palette }) => pairKey(system, palette)))

  for (const { json: system } of systems) {
    const name = String(system.name)
    const own = String((system as { defaultPalette?: unknown }).defaultPalette)
    const ownPalette = paletteByName.get(own)
    if (!ownPalette) {
      faults.push(`${name}: its default palette "${own}" is not among \`palettes\``)
      continue
    }
    catalogue.systems[name] = own
    const lawful = admit(system, ownPalette)
    if (lawful) {
      eager.push(lawful.css)
      // The mode a reader who has not chosen one opens in, which hydration and the pre-paint
      // script both apply.
      if (lawful.system) catalogue.modes[name] = lawful.system.defaultMode
    }

    for (const [paletteName, palette] of paletteByName) {
      if (paletteName === own) continue
      if (wanted && !wanted.has(pairKey(name, paletteName))) continue
      const pairing = admit(system, palette)
      if (pairing) others.set(pairKey(name, paletteName), pairing.css)
    }
  }

  if (faults.length > 0) {
    throw new Error(`polymorph: the theme does not admit —\n  ${faults.join('\n  ')}`)
  }

  const defaultSystem = options.defaultSystem ?? String(systems[0]?.json.name)
  const defaultPalette = catalogue.systems[defaultSystem]
  if (defaultPalette === undefined) {
    throw new Error(`polymorph: defaultSystem "${defaultSystem}" is not among \`systems\``)
  }

  const prepaintOptions: PrepaintOptions = {
    modes: catalogue.modes,
    system: defaultSystem,
    storage: options.storage,
  }
  return {
    catalogue,
    defaultSystem,
    defaultPalette,
    prepaintOptions,
    // Built here so that a `storage` that is not a slug, which `prepaintScript` refuses, fails
    // the build with the other options' faults.
    prepaint: prepaintScript(prepaintOptions),
    eager: eager.join('\n'),
    others,
    fonts: options.fonts === false ? [] : [...fonts].sort(),
    files: [...systems, ...palettes].map(({ file }) => file),
  }
}

/** A brand's icons, compiled: the module that registers them, and every file they are read from. */
interface CompiledBrandIcons {
  module: string
  files: string[]
  /** The faults, as the lines a failed build prints, with paths from the Vite root. */
  faults: string[]
}

/**
 * Compiles the icon declaration at `path`, and writes `icons.d.ts` beside it when it compiles
 * and the file's text changes.
 */
function compileBrandIcons(root: string, path: string): CompiledBrandIcons {
  const file = resolve(root, path)
  // Paths from the Vite root, so a fault names the files as the config does.
  const read = (at: string) => {
    const absolute = resolve(root, at)
    return existsSync(absolute) ? readFileSync(absolute, 'utf8') : null
  }
  const named = relative(root, file) || file
  const compiled = compileIcons({ file: named, text: read(named) }, read)
  const files = [file, ...compiled.files.map((svg) => resolve(root, svg))]
  if (compiled.faults.length > 0)
    return { module: '', files, faults: iconFaultLines(compiled.faults) }
  const types = join(dirname(file), 'icons.d.ts')
  const text = iconsTypes(compiled.names, [
    `The brand's own icon names, from ${basename(file)}: each is an IconRole every member's icon`,
    "prop takes. Written by polymorph's Vite plugin (polymorphTheme's `icons`) when the",
    'declaration changes. Never edit it by hand.',
  ])
  if (!existsSync(types) || readFileSync(types, 'utf8') !== text) writeFileSync(types, text)
  return { module: iconsModule(compiled.drawings), files, faults: [] }
}

function themeModule(compiled: Compiled, storage: string | undefined, icons: boolean): string {
  const loaders = [...compiled.others.keys()].map(
    (key) => `  ${JSON.stringify(key)}: () => import(${JSON.stringify(`${PAIRING}${key}`)}),`,
  )
  const named = storage === undefined ? '' : `, ${JSON.stringify({ storage })}`
  return [
    // The brand's icons register first, so no member draws before they are held.
    ...(icons ? [`import ${JSON.stringify(ICONS)}`] : []),
    `import ${JSON.stringify(THEME_CSS)}`,
    ...compiled.fonts.map((font) => `import ${JSON.stringify(font)}`),
    "import { getPalette, getSystem, hydrateTheme, watchFonts } from '@polymorph/engine/runtime'",
    '',
    `export const catalogue = ${JSON.stringify(compiled.catalogue)}`,
    `export const defaultSystem = ${JSON.stringify(compiled.defaultSystem)}`,
    '',
    'const PAIRINGS = {',
    ...loaders,
    '}',
    '',
    "/** Loads a pairing's stylesheet if it is not in the main one. Call before switching. */",
    'export function ensurePairing(system, palette) {',
    '  const load = PAIRINGS[`${system}/${palette}`]',
    '  return load ? load().then(() => undefined) : Promise.resolve()',
    '}',
    '',
    `hydrateTheme(defaultSystem, catalogue${named})`,
    '{',
    '  const system = getSystem()',
    '  const palette = getPalette()',
    '  if (system !== null && palette !== null) void ensurePairing(system, palette)',
    '}',
    // In development, a warning for each font the system names that the page did not load.
    'watchFonts()',
    '',
  ].join('\n')
}

/**
 * The hash source of the pre-paint script `polymorphTheme` inlines for the same options
 * (`'sha256-…'`), for a Content Security Policy's `script-src` on a host that sends one policy
 * for every request and so cannot send a nonce (`docs/content-security-policy.md`). `root` is
 * the Vite root the documents' paths are relative to. It compiles the documents as the plugin
 * does, so a document that changes a system's `defaultMode` changes the hash.
 *
 * A host that sends a nonce sets Vite's `html.cspNonce` instead: Vite writes that nonce on every
 * script and style tag of the page, the pre-paint script included, and into
 * `<meta property="csp-nonce">`, where the runtime and Vite's own client read it.
 */
export function prepaintHash(options: PolymorphThemeOptions, root: string = process.cwd()): string {
  return prepaintScriptHash(compile(root, options).prepaintOptions)
}

/** Compile system and palette documents into CSS at build time. */
export function polymorphTheme(options: PolymorphThemeOptions): Plugin {
  let root = '.'
  /** Whether this build keeps only the drawings the application names (`houseIcons`). */
  let prunes = false
  /** Each glyph table the build has read: its module and every role's drawing. */
  const tables: { id: string; drawings: Record<string, unknown> }[] = []
  /** The roles each module names, by the module's id. */
  const namedIn = new Map<string, Set<string>>()
  const read = namedRoles(ICON_ROLES)
  /** The roles the modules that survive in the build name, or `null` where every drawing is kept. */
  const namedBy = (chunks: Readonly<Record<string, RenderedModules>>): Set<string> | null => {
    const named = new Set<string>()
    for (const chunk of Object.values(chunks)) {
      for (const [id, module] of Object.entries(chunk.modules)) {
        if (module.renderedLength === 0) continue
        if (ELEMENTS_MODULE.test(id) || SCREEN_MODULE.test(id)) return null
        for (const role of namedIn.get(id) ?? []) named.add(role)
      }
    }
    return named
  }
  let compiled: Compiled | null = null
  let icons: CompiledBrandIcons | null = null
  const current = () => (compiled ??= compile(root, options))
  const declared = options.icons
  /** Every file the declaration has named, kept through a failed compile so a fix reloads. */
  const iconFiles = new Set<string>()
  let watch: ((files: string[]) => void) | undefined
  const currentIcons = (): CompiledBrandIcons => {
    if (declared === undefined) return { module: 'export {}\n', files: [], faults: [] }
    const brand = (icons ??= compileBrandIcons(root, declared))
    for (const file of brand.files) iconFiles.add(file)
    watch?.(brand.files)
    if (brand.faults.length > 0) {
      // Compiled again on the next request, so an edit that fixes a fault is read.
      icons = null
      throw new Error(`polymorph: the brand icons do not compile —\n  ${brand.faults.join('\n  ')}`)
    }
    return brand
  }

  return {
    name: 'polymorph:theme',
    enforce: 'pre',

    configResolved(config) {
      root = config.root
      // A server's build draws whatever a request asks for, and the dev server builds nothing.
      prunes =
        options.houseIcons !== 'all' && config.command === 'build' && config.build.ssr === false
    },

    buildStart() {
      // A declaration with a fault fails the build before any module is served, and its
      // `icons.d.ts` is written before the app's own types are read.
      if (declared !== undefined) currentIcons()
    },

    configureServer(server) {
      // An edit to a system or palette recompiles, and the page reloads with it. So does an edit
      // to the icon declaration or to any SVG file it names, and a file it names arriving.
      const { files } = current()
      watch = (named) => server.watcher.add(named)
      if (declared !== undefined) iconFiles.add(resolve(root, declared))
      server.watcher.add([...files, ...iconFiles])
      const recompile = (file: string) => {
        const changed = resolve(file)
        const theme = files.includes(changed)
        if (!theme && !iconFiles.has(changed)) return
        if (theme) compiled = null
        else icons = null
        for (const module of server.moduleGraph.idToModuleMap.values()) {
          if (module.id?.includes('polymorph')) server.moduleGraph.invalidateModule(module)
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('change', recompile)
      server.watcher.on('add', recompile)
    },

    resolveId(id) {
      if (id.startsWith(LEFT_OUT)) return `\0${id}`
      if (id === THEME) return THEME_ID
      if (id === ICONS) return ICONS_ID
      if (id === THEME_CSS) return THEME_CSS_ID
      if (id.startsWith(PAIRING)) return `${PAIRING_ID}${id.slice(PAIRING.length)}`
      if (id.startsWith(PAIRING_CSS_ID)) return id
      return null
    },

    load(id) {
      if (!id.includes('polymorph')) return null
      if (id.startsWith(`\0${LEFT_OUT}`)) {
        const table = Number(id.slice(LEFT_OUT.length + 1))
        return `export default /*#__PURE__*/ JSON.parse(${JSON.stringify(leftOutToken(table))})\n`
      }
      if (id === ICONS_ID) {
        const brand = currentIcons()
        for (const file of brand.files) this.addWatchFile(file)
        return brand.module
      }
      const theme = current()
      for (const file of theme.files) this.addWatchFile(file)

      if (id === THEME_ID) return themeModule(theme, options.storage, declared !== undefined)
      if (id === THEME_CSS_ID) return theme.eager
      if (id.startsWith(PAIRING_ID)) {
        const key = id.slice(PAIRING_ID.length)
        return `import ${JSON.stringify(`${PAIRING_CSS_ID}${key}.css`)}`
      }
      if (id.startsWith(PAIRING_CSS_ID)) {
        const key = id.slice(PAIRING_CSS_ID.length).replace(/\.css$/, '')
        return theme.others.get(key) ?? ''
      }
      return null
    },

    transform: {
      // After every other plugin, so a module is the JavaScript its framework compiled it to.
      order: 'post',
      async handler(code, id, transformOptions) {
        if (!prunes || transformOptions?.ssr === true || id.startsWith('\0')) return null
        // One plugin may serve a client's build and a server's in one process. A server draws
        // whatever a request asks for, so its table stays whole, which a hydration relies on.
        if (this.environment !== undefined && this.environment.config.consumer !== 'client') {
          return null
        }
        const name = glyphTable(id, code)
        if (name === null) {
          if (canNameRole(id) && !/\.(?:css|scss|sass|less|styl)(?:\?|$)/.test(id)) {
            namedIn.set(id, read(code))
          }
          return null
        }
        const drawings = await drawingsOf(code, (specifier) =>
          this.resolve(specifier, id).then((resolved) => resolved?.id ?? null),
        )
        // A table the build cannot read stays whole.
        if (drawings === null) return null
        const table =
          tables.findIndex((known) => known.id === id) + 1 || tables.push({ id, drawings })
        if (tables[table - 1]) tables[table - 1] = { id, drawings }
        return {
          code:
            `import { leftOutIcons } from '@polymorph/engine'\n` +
            `leftOutIcons(() => import(${JSON.stringify(`${LEFT_OUT}${table}`)}).then((module) => module.default))\n` +
            `export const ${name} = /*#__PURE__*/ JSON.parse(${JSON.stringify(keptToken(table))})\n`,
          // The module is written anew and has no line of its source in it, so it maps to none.
          map: { mappings: '' },
        }
      },
    },

    renderChunk(code, _chunk, _options, meta) {
      if (tables.length === 0 || !code.includes('__POLYMORPH_ICONS_')) return null
      const named = namedBy(meta.chunks)
      let replaced = code
      tables.forEach(({ drawings }, index) => {
        replaced = withDrawings(
          replaced,
          index + 1,
          drawings,
          named ?? new Set(Object.keys(drawings)),
        )
      })
      // The chunk's map is left as it is. A table's literal is the last thing on its line, so
      // no position a map names moves, but for the parenthesis that closes the statement.
      return { code: replaced, map: null }
    },

    transformIndexHtml(html) {
      // The default pairing goes on <html>, so a first visit is themed before any
      // script runs. The pre-paint script then applies a stored choice over it,
      // and with none stored the default mode of the system the page wears.
      const { defaultSystem, defaultPalette, prepaint } = current()
      const tagged = /<html(?![^>]*data-system)/.test(html)
        ? html.replace(
            /<html/,
            `<html data-system="${defaultSystem}" data-palette="${defaultPalette}"`,
          )
        : html
      return {
        html: tagged,
        tags: [{ tag: 'script', children: prepaint, injectTo: 'head-prepend' }],
      }
    },
  }
}
