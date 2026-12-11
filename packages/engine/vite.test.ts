import { createHash } from 'node:crypto'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterAll, describe, expect, it } from 'vitest'

import { PREPAINT_SCRIPT, prepaintScript } from '@polymorph/theme'

import { polymorphTheme, prepaintHash, type PolymorphThemeOptions } from './src/vite'

/**
 * The build-time theme plugin, driven through its own hooks over documents on
 * disk, as Vite drives it. It lives at the package root, not in `src/`, because
 * `src/**` is the engine's browser project and this is a node test about files.
 */

const root = mkdtempSync(join(tmpdir(), 'polymorph-vite-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const write = (name: string, document: object) =>
  writeFileSync(join(root, name), JSON.stringify(document))

write('system.json', {
  name: 'harbourside',
  axes: {
    geometry: 'soft',
    depth: 'borders',
    density: 'standard',
    contrastTemperament: 'standard',
    typePersonality: 'grotesque',
    colorStrategy: 'quiet',
    motionTemperament: 'standard',
    ornament: 'minimal',
  },
  fonts: {
    body: { family: 'Inter Variable' },
    display: { family: 'Inter Variable' },
    mono: { family: 'JetBrains Mono Variable' },
  },
  defaultPalette: 'tide',
  defaultMode: 'light',
})
write('tide.json', {
  name: 'tide',
  accentHue: 220,
  neutralTint: 0.004,
  chromaBudget: 'medium',
  moreContrast: 'tide-strong',
})
write('tide-strong.json', {
  name: 'tide-strong',
  accentHue: 220,
  neutralTint: 0,
  chromaBudget: 'high',
})

// A guest system that opens dark, beside the one above that opens light.
write('night.json', {
  name: 'nightshift',
  axes: {
    geometry: 'sharp',
    depth: 'flat',
    density: 'compact',
    contrastTemperament: 'stark',
    typePersonality: 'mono',
    colorStrategy: 'quiet',
    motionTemperament: 'subtle',
    ornament: 'grid',
  },
  fonts: {
    body: { family: 'Inter Variable' },
    display: { family: 'Inter Variable' },
    mono: { family: 'JetBrains Mono Variable' },
  },
  defaultPalette: 'tide',
  defaultMode: 'dark',
})

/** What the plugin serves for one of its module ids. */
function loaded(options: PolymorphThemeOptions, id: string): string {
  const plugin = polymorphTheme(options)
  ;(plugin.configResolved as (config: { root: string }) => void)({ root })
  const load = plugin.load as unknown as (
    this: { addWatchFile: () => void },
    id: string,
  ) => string | null
  return load.call({ addWatchFile: () => undefined }, id) ?? ''
}

/** The eager stylesheet the plugin serves for `virtual:polymorph/theme.css`. */
function eagerSheet(options: PolymorphThemeOptions): string {
  return loaded(options, '/__polymorph/theme.css')
}

/** The page and the tags the plugin writes into `index.html`. */
function transformed(options: PolymorphThemeOptions, html: string) {
  const plugin = polymorphTheme(options)
  ;(plugin.configResolved as (config: { root: string }) => void)({ root })
  const transform = plugin.transformIndexHtml as unknown as (html: string) => {
    html: string
    tags: { tag: string; children: string; injectTo: string }[]
  }
  return transform(html)
}

describe('a palette with a more-contrast partner', () => {
  it('compiles the partner into the pairing’s own stylesheet, under the media query', () => {
    const css = eagerSheet({
      systems: ['system.json'],
      palettes: ['tide.json', 'tide-strong.json'],
    })
    const query = css.indexOf('@media (prefers-contrast: more), (forced-colors: active) {')
    expect(query).toBeGreaterThan(0)
    expect(css.slice(query)).toContain('[data-system="harbourside"][data-palette="tide"]')
  })

  it('fails the build when the partner is not among the palettes', () => {
    expect(() => eagerSheet({ systems: ['system.json'], palettes: ['tide.json'] })).toThrow(
      /its more-contrast palette "tide-strong" is not among `palettes`/,
    )
  })
})

describe('a first visit', () => {
  const options: PolymorphThemeOptions = {
    systems: ['night.json', 'system.json'],
    palettes: ['tide.json', 'tide-strong.json'],
  }

  it('inlines the pre-paint script built with each system’s default mode', () => {
    const { html, tags } = transformed(options, '<html lang="en"><head></head></html>')
    expect(html).toContain('<html data-system="nightshift" data-palette="tide"')
    expect(tags).toEqual([
      {
        tag: 'script',
        children: prepaintScript({
          modes: { nightshift: 'dark', harbourside: 'light' },
          system: 'nightshift',
        }),
        injectTo: 'head-prepend',
      },
    ])
    expect(tags[0]?.children).toContain('"nightshift":"dark"')
  })

  it('hands hydration the same modes, in the theme module’s catalogue', () => {
    const module_ = loaded(options, '\0polymorph:theme')
    expect(module_).toContain('"modes":{"nightshift":"dark","harbourside":"light"}')
    expect(module_).toContain('hydrateTheme(defaultSystem, catalogue)')
  })

  it('inlines the constant where every system follows the device', () => {
    write('daily.json', {
      name: 'daily',
      axes: {
        geometry: 'soft',
        depth: 'borders',
        density: 'standard',
        contrastTemperament: 'standard',
        typePersonality: 'grotesque',
        colorStrategy: 'quiet',
        motionTemperament: 'standard',
        ornament: 'minimal',
      },
      fonts: {
        body: { family: 'Inter Variable' },
        display: { family: 'Inter Variable' },
        mono: { family: 'JetBrains Mono Variable' },
      },
      defaultPalette: 'tide',
      defaultMode: 'system',
    })
    const { tags } = transformed(
      { systems: ['daily.json'], palettes: ['tide.json', 'tide-strong.json'] },
      '<html><head></head></html>',
    )
    expect(tags[0]?.children).toBe(PREPAINT_SCRIPT)
  })
})

describe('a named storage', () => {
  const options: PolymorphThemeOptions = {
    systems: ['night.json', 'system.json'],
    palettes: ['tide.json', 'tide-strong.json'],
    storage: 'cairn',
  }

  it('inlines the pre-paint script built with the name', () => {
    const { tags } = transformed(options, '<html lang="en"><head></head></html>')
    expect(tags[0]?.children).toBe(
      prepaintScript({
        modes: { nightshift: 'dark', harbourside: 'light' },
        system: 'nightshift',
        storage: 'cairn',
      }),
    )
    expect(tags[0]?.children).toContain(`'cairn:pm-system'`)
  })

  it('hydrates with the same name, so the setters write under it', () => {
    const module_ = loaded(options, '\0polymorph:theme')
    expect(module_).toContain('hydrateTheme(defaultSystem, catalogue, {"storage":"cairn"})')
  })

  it('fails the build on a name that is not a slug', () => {
    for (const storage of ['Cairn', 'cairn app', '</script>', '']) {
      expect(() => loaded({ ...options, storage }, '\0polymorph:theme'), storage).toThrow(
        `polymorph: storage ${JSON.stringify(storage)} is not a slug of lowercase letters, digits and hyphens`,
      )
    }
  })
})

describe('the pre-paint script’s hash source', () => {
  /** The source a policy lists for the script the plugin inlines: its UTF-8 bytes' SHA-256. */
  const sourceOf = (script: string) =>
    `'sha256-${createHash('sha256').update(script, 'utf8').digest('base64')}'`

  it('is the hash of the script the plugin inlines for the same options, byte for byte', () => {
    const cases: PolymorphThemeOptions[] = [
      { systems: ['system.json'], palettes: ['tide.json', 'tide-strong.json'] },
      { systems: ['night.json', 'system.json'], palettes: ['tide.json', 'tide-strong.json'] },
      {
        systems: ['night.json', 'system.json'],
        palettes: ['tide.json', 'tide-strong.json'],
        defaultSystem: 'harbourside',
        storage: 'cairn',
      },
    ]
    for (const options of cases) {
      const { tags } = transformed(options, '<html lang="en"><head></head></html>')
      expect(prepaintHash(options, root)).toBe(sourceOf(tags[0]?.children ?? ''))
    }
  })

  it('fails as the build fails on documents that do not admit', () => {
    expect(() => prepaintHash({ systems: ['system.json'], palettes: ['tide.json'] }, root)).toThrow(
      /its more-contrast palette "tide-strong" is not among `palettes`/,
    )
  })
})

describe('a brand icon declaration', () => {
  // The damson example's declaration and its drawings, copied beside the theme documents, as an
  // app keeps them.
  cpSync(resolve(import.meta.dirname, '../../design/examples/damson'), join(root, 'damson'), {
    recursive: true,
  })
  const options: PolymorphThemeOptions = {
    systems: ['system.json'],
    palettes: ['tide.json', 'tide-strong.json'],
    icons: 'damson/icons.json',
  }

  it('makes the theme module import the icons first, and serves their registration', () => {
    const theme = loaded(options, '\0polymorph:theme')
    expect(theme.split('\n')[0]).toBe('import "virtual:polymorph/icons"')
    const icons = loaded(options, '\0polymorph:icons')
    expect(icons).toContain('import { defineIcons } from "@polymorph/engine"')
    expect(icons).toContain('"delete": [["path",{"d":"M4 7h16"}]')
    expect(icons).toContain('"damson": [')
    expect(icons).toContain('"fill":"currentColor","stroke":"none"')
  })

  it('resolves the virtual module', () => {
    const plugin = polymorphTheme(options)
    const resolveId = plugin.resolveId as unknown as (id: string) => string | null
    expect(resolveId('virtual:polymorph/icons')).toBe('\0polymorph:icons')
  })

  it('writes icons.d.ts beside the declaration, and only when its text changes', () => {
    loaded(options, '\0polymorph:icons')
    const types = join(root, 'damson/icons.d.ts')
    const text = readFileSync(types, 'utf8')
    expect(text).toContain("declare module '@polymorph/engine' {")
    expect(text).toContain('    damson: true')
    const written = statSync(types).mtimeMs
    loaded(options, '\0polymorph:icons')
    expect(statSync(types).mtimeMs).toBe(written)
  })

  it('imports nothing for icons when no declaration is named', () => {
    const theme = loaded(
      { systems: ['system.json'], palettes: ['tide.json', 'tide-strong.json'] },
      '\0polymorph:theme',
    )
    expect(theme).not.toContain('virtual:polymorph/icons')
  })

  it('fails the build with each fault, its file and its fix', () => {
    mkdirSync(join(root, 'broken'), { recursive: true })
    write('broken/icons.json', { roles: { trashcan: 'trash.svg' }, icons: { plum: 'plum.svg' } })
    const plugin = polymorphTheme({ ...options, icons: 'broken/icons.json' })
    ;(plugin.configResolved as (config: { root: string }) => void)({ root })
    expect(() => (plugin.buildStart as unknown as () => void)()).toThrow(
      [
        'polymorph: the brand icons do not compile —',
        '  broken/icons.json: roles.trashcan is not an icon role, so nothing would draw it. ' +
          'Name a role the system card lists, or move it under "icons" as a name of the brand\'s own.',
        '  broken/plum.svg: the file is missing, and icons.plum in broken/icons.json names it. ' +
          'Add it, or correct the path, which is relative to the declaration.',
      ].join('\n'),
    )
  })
})

/**
 * The house drawings a build keeps (`src/icon/named.ts`): the plugin reads each module for the
 * roles it names, replaces a foundation's glyph table with a placeholder, and writes the named
 * drawings into the table and the others into a chunk once the bundler knows which modules
 * survive.
 */
describe('the house drawings a build keeps', () => {
  const options: PolymorphThemeOptions = {
    systems: ['system.json'],
    palettes: ['tide.json', 'tide-strong.json'],
  }
  const TABLE = '/app/node_modules/@polymorph/vue/dist/icon/glyphs.js'
  const TABLE_CODE =
    "const SEARCH = [['circle', { cx: '11', cy: '11', r: '8' }]]\n" +
    "const TRASH = [['path', { d: 'M3 6h18' }]]\n" +
    "const TRUCK = [['path', { d: 'M15 18H9' }]]\n" +
    'export const GLYPHS = { search: SEARCH, delete: TRASH, delivery: TRUCK }\n'

  type Transform = (
    this: {
      resolve: (specifier: string) => Promise<{ id: string } | null>
      environment?: object
    },
    code: string,
    id: string,
    options?: { ssr?: boolean },
  ) => Promise<{ code: string; map?: unknown } | null>
  type RenderChunk = (
    code: string,
    chunk: object,
    options: object,
    meta: { chunks: Record<string, { modules: Record<string, { renderedLength: number }> }> },
  ) => { code: string } | null

  /** The plugin as a build configures it, with its hooks as the bundler calls them. */
  function building(given: PolymorphThemeOptions = options, build: object = { ssr: false }) {
    const plugin = polymorphTheme(given)
    ;(plugin.configResolved as unknown as (config: object) => void)({
      root,
      command: 'build',
      build,
    })
    const handler = (plugin.transform as unknown as { order: string; handler: Transform }).handler
    const transform = (code: string, id: string, ssr = false, environment?: object) =>
      handler.call({ resolve: () => Promise.resolve(null), environment }, code, id, { ssr })
    const renderChunk = plugin.renderChunk as unknown as RenderChunk
    const load = plugin.load as unknown as (id: string) => string | null
    const resolveId = plugin.resolveId as unknown as (id: string) => string | null
    return { transform, renderChunk, load, resolveId }
  }
  /** The chunks of a build whose modules `survive`, each with code left in it. */
  const chunks = (...survive: string[]) => ({
    chunks: {
      'app.js': {
        modules: Object.fromEntries(survive.map((id) => [id, { renderedLength: 1 }])),
      },
    },
  })
  const value = (code: string, name: string): unknown =>
    new Function(
      `${code
        .replace(/^import .*$/gm, '')
        .replace(/^leftOutIcons.*$/gm, '')
        .replace(/export const/g, 'const')
        .replace(/export default/g, 'const default_ =')}; return ${name}`,
    )()

  it('runs after every other plugin, so it reads the JavaScript a framework compiled', () => {
    const plugin = polymorphTheme(options)
    expect((plugin.transform as unknown as { order: string }).order).toBe('post')
  })

  it('keeps the drawings the surviving modules name, and writes the others into a chunk', async () => {
    const build = building()
    expect(await build.transform("h(Icon, { name: 'search' })", '/app/src/App.ts')).toBeNull()
    expect(await build.transform("h(Icon, { name: 'delete' })", '/app/src/Unused.ts')).toBeNull()
    const table = await build.transform(TABLE_CODE, TABLE)
    expect(table?.code).toContain("import { leftOutIcons } from '@polymorph/engine'")
    expect(table?.code).toContain('import("virtual:polymorph/icons-left-out/1")')
    expect(table?.code).not.toContain('M15 18H9')

    const leftOut = build.load(build.resolveId('virtual:polymorph/icons-left-out/1') as string)
    const meta = chunks('/app/src/App.ts', TABLE)
    const kept = build.renderChunk(table?.code as string, {}, {}, meta)
    const rest = build.renderChunk(leftOut as string, {}, {}, meta)
    expect(value(kept?.code as string, 'GLYPHS')).toEqual({
      search: [['circle', { cx: '11', cy: '11', r: '8' }]],
    })
    expect(Object.keys(value(rest?.code as string, 'default_') as object)).toEqual([
      'delete',
      'delivery',
    ])
  })

  it('keeps every drawing where the build draws run-time screens, which name roles in data', async () => {
    const build = building()
    await build.transform("h(Icon, { name: 'search' })", '/app/src/App.ts')
    const table = await build.transform(TABLE_CODE, TABLE)
    const meta = chunks(
      '/app/src/App.ts',
      TABLE,
      '/app/node_modules/@polymorph/screen/dist/walk.js',
    )
    const kept = build.renderChunk(table?.code as string, {}, {}, meta)
    expect(Object.keys(value(kept?.code as string, 'GLYPHS') as object)).toEqual([
      'search',
      'delete',
      'delivery',
    ])
  })

  it('leaves a server environment’s table whole where one plugin serves both builds', async () => {
    const build = building()
    const server = { config: { consumer: 'server' } }
    expect(await build.transform(TABLE_CODE, TABLE, false, server)).toBeNull()
    const client = { config: { consumer: 'client' } }
    expect(await build.transform(TABLE_CODE, TABLE, false, client)).not.toBeNull()
  })

  it('maps the table’s module to no source, since none of its lines is in it', async () => {
    const build = building()
    const table = await build.transform(TABLE_CODE, TABLE)
    expect(table?.map).toEqual({ mappings: '' })
  })

  it('keeps every drawing where the build holds the custom elements, whose pages name roles in markup', async () => {
    const build = building()
    await build.transform("h(Icon, { name: 'search' })", '/app/src/App.ts')
    const table = await build.transform(TABLE_CODE, TABLE)
    const meta = chunks(
      '/app/src/App.ts',
      TABLE,
      '/app/node_modules/@polymorph/elements/dist/loader.js',
    )
    const kept = build.renderChunk(table?.code as string, {}, {}, meta)
    expect(Object.keys(value(kept?.code as string, 'GLYPHS') as object)).toEqual([
      'search',
      'delete',
      'delivery',
    ])
  })

  it('reads no role from a runtime the members are built on', async () => {
    const build = building()
    await build.transform("on('search')", '/app/node_modules/react-dom/index.js')
    const table = await build.transform(TABLE_CODE, TABLE)
    const kept = build.renderChunk(
      table?.code as string,
      {},
      {},
      chunks('/app/node_modules/react-dom/index.js', TABLE),
    )
    expect(value(kept?.code as string, 'GLYPHS')).toEqual({})
  })

  it('leaves the table whole for a server, for `houseIcons: "all"`, and where it cannot read the table', async () => {
    expect(await building(options, { ssr: true }).transform(TABLE_CODE, TABLE)).toBeNull()
    expect(await building().transform(TABLE_CODE, TABLE, true)).toBeNull()
    expect(
      await building({ ...options, houseIcons: 'all' }).transform(TABLE_CODE, TABLE),
    ).toBeNull()
    expect(
      await building().transform(
        "import { x } from 'nowhere'\nexport const GLYPHS = { search: x }",
        TABLE,
      ),
    ).toBeNull()
  })

  it('leaves the table whole on the dev server', async () => {
    const plugin = polymorphTheme(options)
    ;(plugin.configResolved as unknown as (config: object) => void)({
      root,
      command: 'serve',
      build: { ssr: false },
    })
    const handler = (plugin.transform as unknown as { handler: Transform }).handler
    expect(
      await handler.call({ resolve: () => Promise.resolve(null) }, TABLE_CODE, TABLE),
    ).toBeNull()
  })
})
