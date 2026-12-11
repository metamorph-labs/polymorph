import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { publishedTools } from '../../../../packages/cli/src/init'
import { mcpConfig } from '../../../../packages/cli/src/init-app'
import { NATIVE_PLATFORMS } from '../../../../packages/cli/src/init-native'
import { TEMPLATES } from '../../../../packages/cli/src/init-template'
import { DEFAULT_SYSTEM } from '../../../../packages/cli/src/plan'
import { REGISTRY } from '../registry'
import { PUBLISHED_NAMES } from './facts'
import {
  CDN,
  FLOORS,
  GUIDE,
  INIT_SYSTEM,
  MCP_CONFIG,
  needs,
  QUICK_START,
  RELEASE,
  STARTER,
  TARGETS,
  THEME_FONTS,
} from './install'

/**
 * The install page prints commands a reader runs outside this repository. These assertions hold
 * them to the files they name, the CLI's own templates and the guide they link.
 */

const ROOT = resolve(import.meta.dirname, '../../../..')
const read = (path: string) => readFileSync(resolve(ROOT, path), 'utf8')

/** GitHub's anchor for a Markdown heading. */
const anchorOf = (heading: string) =>
  `#${heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s/g, '-')}`

const snippets = TARGETS.flatMap((target) => [
  ...(target.create === undefined ? [] : [target.create]),
  ...target.add,
])

describe('the install page', () => {
  it('starts a new app with the system polymorph init uses', () => {
    expect(INIT_SYSTEM).toBe(DEFAULT_SYSTEM)
  })

  it('offers the starter by the template name the CLI takes', () => {
    const [, template] = /--template (\S+)/.exec(STARTER) ?? []
    expect(TEMPLATES).toContain(template)
  })

  it('starts each native app with the platform the CLI takes', () => {
    for (const platform of NATIVE_PLATFORMS) {
      const create = TARGETS.find((target) => target.value === platform)?.create?.code ?? ''
      expect(create, platform).toMatch(new RegExp(` init \\S+ --platform ${platform}( |$)`))
    }
  })

  it('shows the MCP config the published tools write into .mcp.json', () => {
    const tools = publishedTools(REGISTRY)
    expect(JSON.parse(MCP_CONFIG)).toEqual(
      JSON.parse(mcpConfig({ command: tools.command, args: [...tools.args, 'mcp'] })),
    )
  })

  it('copies theme files that exist', () => {
    const palette = REGISTRY.theme.systems.find((system) => system.name === INIT_SYSTEM)
    expect(existsSync(resolve(ROOT, `design/systems/${INIT_SYSTEM}.json`))).toBe(true)
    expect(existsSync(resolve(ROOT, `design/palettes/${palette?.defaultPalette}.json`))).toBe(true)
  })

  it('links sections of docs/consuming.md that exist', () => {
    const headings = new Set(
      read('docs/consuming.md')
        .split('\n')
        .filter((line) => /^#{2,3} /.test(line))
        .map((line) => anchorOf(line.replace(/^#+ /, ''))),
    )
    expect(GUIDE).toBe('/guides/consuming')
    for (const target of TARGETS) expect(headings, target.value).toContain(target.anchor)
  })

  it('says an existing app installs from npm with no setup, as docs/consuming.md does', () => {
    // The page drops the `.npmrc` step because the guide says none is needed. When the guide
    // stops saying so, this fails, and the step comes back.
    expect(read('docs/consuming.md')).toMatch(
      /npmjs\.com[\s\S]{0,80}aliases install with no\s+configuration and no token/,
    )
    for (const target of TARGETS) {
      for (const step of target.add) expect(step.code ?? '').not.toContain('_authToken')
    }
  })

  it('writes each Vite plugin import as the CLI writes it', () => {
    const templates = readdirSync(resolve(ROOT, 'packages/cli/src'))
      .filter((file) => /^init.*\.ts$/.test(file) && !file.endsWith('.test.ts'))
      .map((file) => read(`packages/cli/src/${file}`))
      .join('\n')
    const imports = snippets
      .flatMap((snippet) => snippet.code.split('\n'))
      .filter((line) =>
        /^import .* from '(@vitejs|@sveltejs|vite-plugin-solid|@analogjs)/.test(line),
      )
    expect(imports.length).toBeGreaterThan(0)
    for (const line of imports) expect(templates, line).toContain(line)
  })

  it('names only published packages', () => {
    const named = [
      ...[QUICK_START, ...snippets.map((snippet) => snippet.code)]
        .join('\n')
        .matchAll(/'(@polymorph\/[a-z-]+)|"(@polymorph\/[a-z-]+)"/g),
    ].map((match) => match[1] ?? match[2])
    expect(named.length).toBeGreaterThan(0)
    for (const name of named) expect(Object.keys(PUBLISHED_NAMES), name).toContain(name)
  })
})

describe('the steps for an app that exists', () => {
  /** Each web target whose steps write a Vite config, which imports the theme's fonts. */
  const bundled = TARGETS.filter((target) =>
    target.add.some((step) => step.code.includes('// vite.config.ts')),
  )

  it('install every font the theme plugin imports, at the registry’s range', () => {
    // The theme module imports each font package of each system it compiles
    // (`packages/engine/src/vite.ts`), so a missing one fails the first build.
    const system = REGISTRY.theme.systems.find((entry) => entry.name === INIT_SYSTEM)
    expect(THEME_FONTS).toEqual([...new Set(system?.fonts.map((font) => font.package))].sort())
    expect(THEME_FONTS.length).toBeGreaterThan(0)
    expect(bundled.map((target) => target.value)).toEqual([
      'react',
      'vue',
      'svelte',
      'solid',
      'angular',
    ])
    for (const target of bundled) {
      const packages = target.add.find((step) => step.code.startsWith('// package.json'))
      for (const font of THEME_FONTS) {
        const range = REGISTRY.packages[font]
        expect(range, font).toBeDefined()
        expect(packages?.code, `${target.value}: ${font}`).toContain(`"${font}": "${range}"`)
      }
    }
    // The guide's own list of dependencies names the same fonts.
    const guide = read('docs/consuming.md')
    for (const font of THEME_FONTS) {
      expect(guide).toContain(`"${font}": "${REGISTRY.packages[font]}"`)
    }
  })
})

describe('the framework each target needs', () => {
  const manifest = (dir: string) =>
    JSON.parse(read(`packages/${dir}/package.json`)) as {
      peerDependencies?: Record<string, string>
    }

  it('is the peer range of the framework’s foundation and vocabulary', () => {
    for (const [value, floor] of Object.entries(FLOORS)) {
      for (const dir of [value, `${value}-ui`]) {
        expect(manifest(dir).peerDependencies?.[floor.package], dir).toBe(floor.range)
      }
      expect(TARGETS.find((target) => target.value === value)?.floor, value).toBe(floor)
    }
  })

  it('reads the range as a sentence', () => {
    expect(needs({ name: 'React', package: 'react', range: '^19.0.0' })).toBe('Needs React 19.')
    expect(needs({ name: 'Vue', package: 'vue', range: '^3.5.0' })).toBe(
      'Needs Vue 3.5 or a later 3.x.',
    )
    expect(needs({ name: 'Svelte', package: 'svelte', range: '^5.46.4' })).toBe(
      'Needs Svelte 5.46.4 or a later 5.x.',
    )
    expect(needs({ name: 'Solid', package: 'solid-js', range: '^1.9.0', nextMajorOut: true })).toBe(
      'Needs Solid 1.9 or a later 1.x. Solid 2 isn’t supported yet.',
    )
    // Every floor is a caret range, which the sentence reads; another form is printed as it is.
    for (const floor of Object.values(FLOORS)) expect(floor.range).toMatch(/^\^\d+\.\d+\.\d+$/)
  })

  it('is stated in docs/frameworks.md as the packages declare it', () => {
    const doc = read('docs/frameworks.md')
    for (const floor of Object.values(FLOORS)) {
      const row = doc.split('\n').find((line) => line.startsWith(`| ${floor.name} |`))
      expect(row, floor.name).toBeDefined()
      expect(row).toContain(`| \`${floor.package}\` | \`${floor.range}\` |`)
      if (floor.nextMajorOut) {
        const next = Number(/^\^(\d+)/.exec(floor.range)?.[1]) + 1
        expect(row).toContain(`${floor.name} ${next} is not supported yet`)
      }
    }
  })
})

describe('the page with no build, from a CDN', () => {
  const html = TARGETS.find((target) => target.value === 'html')
  const step = html?.add.find((snippet) => snippet.code.includes(CDN))

  it('loads the published elements at this release’s exact version', () => {
    expect(CDN).toBe(
      `https://cdn.jsdelivr.net/npm/${PUBLISHED_NAMES['@polymorph/elements-ui']}@${RELEASE}/dist/cdn`,
    )
    expect(RELEASE).toMatch(/^\d+\.\d+\.\d+$/)
    expect(step).toBeDefined()
  })

  it('names only files the elements build writes into dist/cdn', () => {
    // `packages/elements-ui/packaging.test.ts` holds the build to these names.
    const written = new Set([
      'polymorph.js',
      'polymorph-all.js',
      'polymorph.css',
      'prepaint.js',
      ...REGISTRY.theme.systems.map((system) => `themes/${system.name}.css`),
    ])
    const named = [...(step?.code ?? '').matchAll(/"(https:[^"]+)"/g)]
      .map((match) => match[1] as string)
      .filter((href) => href.startsWith(CDN))
      .map((href) => href.slice(CDN.length + 1))
    expect(named).toEqual([
      'prepaint.js',
      'polymorph.css',
      `themes/${INIT_SYSTEM}.css`,
      'polymorph.js',
    ])
    for (const file of named) expect(written, file).toContain(file)
    expect(step?.help).toContain('polymorph-all.js')
  })

  it('links the theme’s fonts at a version the registry takes', () => {
    for (const font of THEME_FONTS) {
      const version = (REGISTRY.packages[font] ?? '').replace(/^\^/, '')
      expect(step?.code).toContain(`https://cdn.jsdelivr.net/npm/${font}@${version}/index.css`)
    }
  })
})

describe('the docs give commands a reader can run', () => {
  /**
   * A command that runs a file of a checkout (`node ../polymorph/…`) needs a clone the reader
   * does not have. The docs give the published tools' command instead, and a checkout's command
   * only where the line says it is one, as a comment that names the checkout.
   */
  const checkoutCommand = /\bnode \.\.\/polymorph\//

  it('in docs/, the package READMEs and the root README', () => {
    const files = [
      ...readdirSync(resolve(ROOT, 'docs'))
        .filter((file) => file.endsWith('.md'))
        .map((file) => `docs/${file}`),
      ...readdirSync(resolve(ROOT, 'packages'))
        .map((dir) => `packages/${dir}/README.md`)
        .filter((file) => existsSync(resolve(ROOT, file))),
      'README.md',
    ]
    const found = files.flatMap((file) =>
      read(file)
        .split('\n')
        .map((line, index) => ({ at: `${file}:${index + 1}`, line }))
        .filter(({ line }) => checkoutCommand.test(line) && !/#.*\bcheckout\b/.test(line)),
    )
    expect(found.map(({ at, line }) => `${at}: ${line.trim()}`)).toEqual([])
  })

  it('on the install page', () => {
    for (const snippet of snippets) expect(snippet.code, snippet.title).not.toMatch(checkoutCommand)
  })
})
